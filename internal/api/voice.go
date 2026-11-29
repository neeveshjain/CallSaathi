package api

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/ai"
	"github.com/neeveshjain/CallSaathi/internal/httpx"
	"github.com/neeveshjain/CallSaathi/internal/id"
	"github.com/neeveshjain/CallSaathi/internal/policy"
	"github.com/neeveshjain/CallSaathi/internal/store"
)

// The model proposes; this file checks and applies. A proposal is read
// back to the user and nothing changes until they say yes (SET-3).

const (
	maxInstruction = 600
	maxSpeech      = 800
	maxAudioBytes  = 10 << 20
	pendingTTL     = 10 * time.Minute
)

// step is one checked change, ready to apply.
type step struct {
	sentence string
	apply    func(ctx context.Context, a *API, now time.Time) error
	// ask is set when the person named matches several saved people.
	ask *ask
	// source is the model's action, kept to resolve again after a choice.
	source ai.Action
}

type ask struct {
	said    string
	options []store.Contact
}

type pending struct {
	steps   []step
	created time.Time
}

type voiceState struct {
	mu      sync.Mutex
	pending map[string]*pending
}

func (v *voiceState) put(p *pending) string {
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.pending == nil {
		v.pending = map[string]*pending{}
	}
	for key, old := range v.pending {
		if time.Since(old.created) > pendingTTL {
			delete(v.pending, key)
		}
	}
	key := id.New()
	v.pending[key] = p
	return key
}

func (v *voiceState) get(key string) *pending {
	v.mu.Lock()
	defer v.mu.Unlock()
	return v.pending[key]
}

func (v *voiceState) take(key string) *pending {
	v.mu.Lock()
	defer v.mu.Unlock()
	p := v.pending[key]
	delete(v.pending, key)
	return p
}

func unavailable(w http.ResponseWriter) {
	httpx.Error(w, http.StatusServiceUnavailable, "not_configured")
}

// transcribe turns a recording from the app into text. The audio is not
// kept: it is passed to the recogniser and dropped.
func (a *API) transcribe(w http.ResponseWriter, r *http.Request) {
	if a.Transcriber == nil {
		unavailable(w)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxAudioBytes)
	var audio []byte
	contentType := r.Header.Get("Content-Type")
	if strings.HasPrefix(contentType, "multipart/form-data") {
		file, header, err := r.FormFile("audio")
		if err != nil {
			httpx.Error(w, http.StatusBadRequest, "bad_request")
			return
		}
		defer func() { _ = file.Close() }()
		if audio, err = io.ReadAll(file); err != nil {
			httpx.Error(w, http.StatusBadRequest, "bad_request")
			return
		}
		contentType = header.Header.Get("Content-Type")
	} else {
		var err error
		if audio, err = io.ReadAll(r.Body); err != nil {
			httpx.Error(w, http.StatusBadRequest, "bad_request")
			return
		}
	}
	if len(audio) == 0 {
		httpx.Error(w, http.StatusBadRequest, "no_audio")
		return
	}
	text, err := a.Transcriber.Transcribe(r.Context(), audio, contentType)
	if err != nil {
		a.vendorFailed(w, r)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"text": text})
}

// vendorFailed reports a model or speech service failing, by route only.
func (a *API) vendorFailed(w http.ResponseWriter, r *http.Request) {
	if a.Log != nil {
		a.Log.Error("ai request failed", "route", r.Pattern)
	}
	httpx.Error(w, http.StatusBadGateway, "ai_unavailable")
}

func voiceOf(user store.User) string {
	settings := settingsOf(user)
	if v, _ := settings["voiceId"].(string); strings.Contains(v, "vikram") {
		return "man"
	}
	return "woman"
}

// speak returns speech for a short text, in the user's chosen voice.
func (a *API) speak(w http.ResponseWriter, r *http.Request) {
	// The app's audio player can only GET, so the text may come either way.
	var body struct {
		Text string `json:"text"`
	}
	if r.Method == http.MethodGet {
		body.Text = r.URL.Query().Get("text")
	} else if !decode(w, r, &body) {
		return
	}
	text := strings.TrimSpace(body.Text)
	if text == "" || len(text) > maxSpeech {
		httpx.Error(w, http.StatusBadRequest, "bad_text")
		return
	}
	// A voice may be asked for by name, to hear one before choosing it.
	voice := r.URL.Query().Get("voice")
	if voice != "woman" && voice != "man" {
		voice = ""
	}
	a.sayAs(w, r, text, voice)
}

func (a *API) say(w http.ResponseWriter, r *http.Request, text string) { a.sayAs(w, r, text, "") }

// sayAs speaks in the given voice, or the user's chosen one when empty.
func (a *API) sayAs(w http.ResponseWriter, r *http.Request, text, voice string) {
	if a.Speaker == nil {
		unavailable(w)
		return
	}
	user, err := a.Store.User(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	if voice == "" {
		voice = voiceOf(user)
	}
	clip, err := a.speech.get(voice+"\x00"+text, func() ([]byte, string, error) {
		return a.Speaker.Speak(r.Context(), text, voice)
	})
	if err != nil {
		a.vendorFailed(w, r)
		return
	}
	w.Header().Set("Content-Type", clip.contentType)
	w.Header().Set("Cache-Control", "private, no-store")
	// ServeContent answers byte-range requests and gives the length. An
	// iPhone's player asks for the audio in ranges and will not play
	// speech sent as one unmeasured stream.
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(clip.audio))
}

// speechCache keeps what was recently spoken. A phone fetches one clip
// with several requests, and each must get the same bytes without the
// words being sent to the speech service again.
type speechCache struct {
	mu    sync.Mutex
	clips map[string]*speechClip
	order []string
}

type speechClip struct {
	once        sync.Once
	audio       []byte
	contentType string
	err         error
}

const maxClips = 40

func (c *speechCache) get(key string, make func() ([]byte, string, error)) (*speechClip, error) {
	c.mu.Lock()
	if c.clips == nil {
		c.clips = map[string]*speechClip{}
	}
	clip := c.clips[key]
	if clip == nil {
		clip = &speechClip{}
		c.clips[key] = clip
		c.order = append(c.order, key)
		if len(c.order) > maxClips {
			delete(c.clips, c.order[0])
			c.order = c.order[1:]
		}
	}
	c.mu.Unlock()
	clip.once.Do(func() { clip.audio, clip.contentType, clip.err = make() })
	if clip.err != nil {
		// A failure is not remembered: the next request tries again.
		c.mu.Lock()
		if c.clips[key] == clip {
			delete(c.clips, key)
		}
		c.mu.Unlock()
		return nil, clip.err
	}
	return clip, nil
}

// digestAudio speaks today's digest. It says only the stored lines (SUM-10).
func (a *API) digestAudio(w http.ResponseWriter, r *http.Request) {
	lines, err := a.todaysDigest(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	if len(lines) == 0 {
		httpx.Error(w, http.StatusNotFound, "not_found")
		return
	}
	text := strings.Join(lines, " ")
	if len(text) > 4*maxSpeech {
		text = text[:4*maxSpeech]
	}
	a.say(w, r, text)
}

// matchPeople finds the saved people a spoken name could mean.
func matchPeople(said string, contacts []store.Contact) []store.Contact {
	said = strings.ToLower(strings.TrimSpace(said))
	if said == "" {
		return nil
	}
	var exact, loose []store.Contact
	for _, c := range contacts {
		name := strings.ToLower(c.Name)
		switch {
		case name == said:
			exact = append(exact, c)
		case strings.EqualFold(firstName(c.Name), said) || strings.Contains(name, said) ||
			(c.Relation != "" && strings.EqualFold(c.Relation, said)):
			loose = append(loose, c)
		}
	}
	if len(exact) > 0 {
		return exact
	}
	return loose
}

var doActions = map[string]policy.Action{
	"put_through":    policy.AttemptPutThrough,
	"take_message":   policy.TakeMessage,
	"offer_callback": policy.OfferCallback,
	"decline":        policy.Decline,
}

type refusal struct{ text, reason string }

func (r refusal) Error() string { return r.text }

func refuse(text, reason string) error { return refusal{text, reason} }

func cleanSentence(s, fallback string) string {
	s = strings.TrimSpace(s)
	if s == "" || len(s) > 200 {
		return fallback
	}
	return s
}

// check turns one proposed action into a step, or says why not. `chosen`
// is the saved person picked by the user when the name was ambiguous.
func (a *API) check(action ai.Action, contacts []store.Contact, chosen *store.Contact) (step, error) {
	st := step{source: action}

	// Anything said to callers or remembered must not carry a secret (REL-6).
	if policy.ContainsSecret(action.Text) {
		return st, refuse("I won’t keep that.", "It looks like an OTP, PIN, password or card number, and I never store or say those.")
	}

	person := func() (*store.Contact, error) {
		if chosen != nil {
			return chosen, nil
		}
		found := matchPeople(action.Person, contacts)
		switch len(found) {
		case 0:
			name := strings.TrimSpace(action.Person)
			if name == "" {
				return nil, refuse("I didn’t catch who you meant.", "Say their name as it is saved.")
			}
			return nil, refuse("I don’t have "+name+" saved.", "I can only set this for someone in your saved people.")
		case 1:
			return &found[0], nil
		}
		st.ask = &ask{said: action.Person, options: found}
		return nil, nil
	}

	categories := func() ([]policy.Category, error) {
		var out []policy.Category
		for _, c := range action.Categories {
			if cat, ok := categories[c]; ok {
				out = append(out, cat)
			}
		}
		if len(out) == 0 {
			return nil, refuse("I didn’t catch which calls you meant.", "Say the kind of caller, such as sales or recruiters.")
		}
		return out, nil
	}

	switch action.Kind {
	case ai.DeclineCategory:
		cats, err := categories()
		if err != nil {
			return st, err
		}
		st.sentence = cleanSentence(action.Sentence, "I’ll decline those calls.")
		st.apply = func(ctx context.Context, a *API, now time.Time) error {
			_, err := a.Store.CreateRule(ctx, store.Rule{
				Type: policy.CategoryDecline, Payload: store.RulePayload{Categories: cats},
				Sentence: st.sentence, Source: "said", CreatedAt: now,
			})
			return err
		}

	case ai.AllowCategory:
		cats, err := categories()
		if err != nil {
			return st, err
		}
		days := action.Days
		if days < 0 || days > 365 {
			days = 0
		}
		st.sentence = cleanSentence(action.Sentence, "I’ll let those callers leave their details.")
		st.apply = func(ctx context.Context, a *API, now time.Time) error {
			rule := store.Rule{
				Type: policy.CategoryAllow, Payload: store.RulePayload{Categories: cats},
				Sentence: st.sentence, Source: "said", CreatedAt: now,
			}
			if days > 0 {
				until := now.Add(time.Duration(days) * 24 * time.Hour)
				rule.ExpiresAt = &until
			}
			_, err := a.Store.CreateRule(ctx, rule)
			return err
		}

	case ai.PersonRule:
		do, ok := doActions[action.Do]
		if !ok {
			return st, refuse("I didn’t catch what to do with their calls.", "Say whether to take a message, decline, or put them through.")
		}
		c, err := person()
		if err != nil || c == nil {
			return st, err
		}
		st.sentence = cleanSentence(action.Sentence, "I’ll do that when "+firstName(c.Name)+" calls.")
		st.apply = func(ctx context.Context, a *API, now time.Time) error {
			_, err := a.Store.CreateRule(ctx, store.Rule{
				Type: policy.NumberRule, Payload: store.RulePayload{ContactID: c.ID, Do: do},
				Sentence: st.sentence, Source: "said", CreatedAt: now,
			})
			return err
		}

	case ai.CustomMessage:
		text := strings.TrimSpace(action.Text)
		if text == "" || len(text) > 300 {
			return st, refuse("I didn’t catch the message.", "Say what I should tell them, in a sentence or two.")
		}
		then, ok := doActions[action.Do]
		if !ok {
			then = policy.TakeMessage
		}
		payload := store.RulePayload{Text: text, Do: then}
		who := ""
		if strings.TrimSpace(action.Person) != "" || chosen != nil {
			c, err := person()
			if err != nil || c == nil {
				return st, err
			}
			payload.ContactID, who = c.ID, firstName(c.Name)
		} else if validGroup(action.Group) {
			payload.Group, who = action.Group, "your "+action.Group
		} else {
			return st, refuse("I didn’t catch who the message is for.", "Say a saved person, or a group such as family or clients.")
		}
		st.sentence = fmt.Sprintf("I’ll tell %s: “%s”", who, text)
		st.apply = func(ctx context.Context, a *API, now time.Time) error {
			_, err := a.Store.CreateRule(ctx, store.Rule{
				Type: policy.CustomMessage, Payload: payload, Sentence: st.sentence, Source: "said", CreatedAt: now,
			})
			return err
		}

	case ai.SetPriority:
		c, err := person()
		if err != nil || c == nil {
			return st, err
		}
		priority := action.Priority
		if priority {
			st.sentence = firstName(c.Name) + " will always ring."
		} else {
			st.sentence = firstName(c.Name) + " will no longer always ring."
		}
		st.apply = func(ctx context.Context, a *API, _ time.Time) error {
			return a.Store.SetPriority(ctx, c.ID, priority)
		}

	case ai.Quiet:
		minutes := action.Minutes
		if minutes <= 0 {
			minutes = 60
		}
		if minutes > int(MaxQuiet.Minutes()) {
			return st, refuse("I can keep it quiet for 12 hours at most.", "Do Not Disturb always has an end, so a missed call is never missed for long.")
		}
		st.sentence = cleanSentence(action.Sentence, fmt.Sprintf("I’ll keep it quiet for %d minutes.", minutes))
		st.apply = func(ctx context.Context, a *API, now time.Time) error {
			until := now.Add(time.Duration(minutes) * time.Minute)
			return a.Store.SetQuiet(ctx, &until)
		}

	case ai.EndQuiet:
		st.sentence = "I’ll stop keeping it quiet."
		st.apply = func(ctx context.Context, a *API, _ time.Time) error { return a.Store.SetQuiet(ctx, nil) }

	case ai.Fact:
		text := strings.TrimSpace(action.Text)
		section := action.Section
		if text == "" || len(text) > 200 {
			return st, refuse("I didn’t catch what to remember.", "Say it in one sentence.")
		}
		switch section {
		case "hours", "routines", "interests", "expected":
		default:
			section = "routines"
		}
		st.sentence = cleanSentence(action.Sentence, "I’ll remember that.")
		st.apply = func(ctx context.Context, a *API, now time.Time) error {
			_, err := a.Store.AddFact(ctx, store.Fact{Section: section, Text: text, Source: "said", CreatedAt: now})
			return err
		}

	default:
		return st, refuse("I can’t do that yet.", "I can set rules for calls, important people, quiet time and things to remember.")
	}
	return st, nil
}

type voiceOption struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Number string `json:"number"`
}

// reply sends where a proposal stands: a question to answer first, or
// the sentences to confirm.
func (a *API) reply(w http.ResponseWriter, key string, p *pending) {
	for _, st := range p.steps {
		if st.ask == nil {
			continue
		}
		options := make([]voiceOption, 0, len(st.ask.options))
		for _, c := range st.ask.options {
			number := ""
			if len(c.Numbers) > 0 {
				number = mask(c.Numbers[0])
			}
			options = append(options, voiceOption{c.ID, c.Name, number})
		}
		httpx.JSON(w, http.StatusOK, map[string]any{
			"kind": "choose", "id": key, "question": "Which " + st.ask.said + "?", "options": options,
		})
		return
	}
	readBack := make([]string, 0, len(p.steps))
	for _, st := range p.steps {
		readBack = append(readBack, st.sentence)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"kind": "confirm", "id": key, "readBack": readBack})
}

func writeRefusal(w http.ResponseWriter, r refusal) {
	httpx.JSON(w, http.StatusOK, map[string]string{"kind": "refusal", "text": r.text, "reason": r.reason})
}

// interpret reads one instruction and answers with what it would do.
// Nothing is changed here.
func (a *API) interpret(w http.ResponseWriter, r *http.Request) {
	if a.Interpreter == nil {
		unavailable(w)
		return
	}
	var body struct {
		Text string `json:"text"`
	}
	if !decode(w, r, &body) {
		return
	}
	text := strings.TrimSpace(body.Text)
	if text == "" {
		httpx.JSON(w, http.StatusOK, map[string]string{"kind": "unclear"})
		return
	}
	if len(text) > maxInstruction {
		httpx.Error(w, http.StatusBadRequest, "too_long")
		return
	}
	ctx := r.Context()
	user, err := a.Store.User(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	contacts, err := a.Store.Contacts(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	// The model is given names only: never a number.
	known := ai.Known{UserName: user.Name, Language: user.Language}
	for _, c := range contacts {
		known.People = append(known.People, c.Name)
	}
	proposal, err := a.Interpreter.Interpret(ctx, text, known)
	if err != nil {
		a.vendorFailed(w, r)
		return
	}
	if strings.TrimSpace(proposal.Refusal) != "" {
		writeRefusal(w, refusal{cleanSentence(proposal.Refusal, "I won’t do that."), cleanSentence(proposal.Reason, "It is one of the things I never do.")})
		return
	}
	if len(proposal.Actions) == 0 {
		httpx.JSON(w, http.StatusOK, map[string]string{"kind": "unclear"})
		return
	}
	if len(proposal.Actions) > 5 {
		proposal.Actions = proposal.Actions[:5]
	}
	p := &pending{created: time.Now()}
	for _, action := range proposal.Actions {
		st, err := a.check(action, contacts, nil)
		var no refusal
		if errors.As(err, &no) {
			writeRefusal(w, no)
			return
		}
		if err != nil {
			a.fail(w, r, err)
			return
		}
		p.steps = append(p.steps, st)
	}
	a.reply(w, a.voice.put(p), p)
}

// choose answers "which Rahul?" for the first step still waiting.
func (a *API) choose(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ID       string `json:"id"`
		OptionID string `json:"optionId"`
	}
	if !decode(w, r, &body) {
		return
	}
	p := a.voice.get(body.ID)
	if p == nil {
		httpx.Error(w, http.StatusNotFound, "not_found")
		return
	}
	for i, st := range p.steps {
		if st.ask == nil {
			continue
		}
		for _, c := range st.ask.options {
			if c.ID != body.OptionID {
				continue
			}
			chosen := c
			resolved, err := a.check(st.source, nil, &chosen)
			var no refusal
			if errors.As(err, &no) {
				writeRefusal(w, no)
				return
			}
			if err != nil {
				a.fail(w, r, err)
				return
			}
			p.steps[i] = resolved
			a.reply(w, body.ID, p)
			return
		}
		httpx.Error(w, http.StatusBadRequest, "unknown_option")
		return
	}
	a.reply(w, body.ID, p)
}

// confirm applies a proposal the user said yes to. It can be used once.
func (a *API) confirm(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ID string `json:"id"`
	}
	if !decode(w, r, &body) {
		return
	}
	p := a.voice.take(body.ID)
	if p == nil {
		httpx.Error(w, http.StatusNotFound, "not_found")
		return
	}
	now := a.now()
	for _, st := range p.steps {
		if st.ask != nil || st.apply == nil {
			httpx.Error(w, http.StatusConflict, "not_ready")
			return
		}
	}
	for _, st := range p.steps {
		if err := st.apply(r.Context(), a, now); err != nil {
			a.fail(w, r, err)
			return
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"said": "Done."})
}

// ---------- what Saathi knows, and reminders ----------

type factJSON struct {
	ID       string `json:"id"`
	Section  string `json:"section"`
	Text     string `json:"text"`
	Source   string `json:"source"`
	SourceAt string `json:"sourceAt"`
}

func (a *API) knowledge(w http.ResponseWriter, r *http.Request) {
	facts, err := a.Store.Facts(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	out := make([]factJSON, 0, len(facts))
	for _, f := range facts {
		out = append(out, factJSON{f.ID, f.Section, f.Text, "said", iso(f.CreatedAt)})
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"facts": out, "suggestions": []any{}})
}

func (a *API) deleteFact(w http.ResponseWriter, r *http.Request) {
	if err := a.Store.DeleteFact(r.Context(), r.PathValue("id")); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type reminderJSON struct {
	ID   string `json:"id"`
	Text string `json:"text"`
	From string `json:"from"`
	At   string `json:"at"`
}

func toReminders(list []store.Reminder) []reminderJSON {
	out := make([]reminderJSON, 0, len(list))
	for _, rem := range list {
		out = append(out, reminderJSON{rem.ID, rem.Text, rem.From, iso(rem.DueAt)})
	}
	return out
}

func (a *API) reminders(w http.ResponseWriter, r *http.Request) {
	list, err := a.Store.Reminders(r.Context(), "saved")
	if err != nil {
		a.fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, toReminders(list))
}

// patchReminder answers a suggestion (save or dismiss) or acts on a saved
// reminder (done, later, restore).
func (a *API) patchReminder(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Action string `json:"action"`
	}
	if !decode(w, r, &body) {
		return
	}
	ctx, reminderID := r.Context(), r.PathValue("id")
	var err error
	switch body.Action {
	case "save", "restore":
		err = a.Store.SetReminder(ctx, reminderID, "saved", nil)
	case "dismiss":
		err = a.Store.SetReminder(ctx, reminderID, "dismissed", nil)
	case "done":
		err = a.Store.SetReminder(ctx, reminderID, "done", nil)
	case "later":
		// "Later": ask again in an hour.
		due := a.now().Add(time.Hour)
		if _, err = a.Store.ReminderDue(ctx, reminderID); err == nil {
			err = a.Store.SetReminder(ctx, reminderID, "saved", &due)
		}
	default:
		httpx.Error(w, http.StatusBadRequest, "bad_request")
		return
	}
	if err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// followUpTime reads the time the agent gave for a commitment. With no
// usable time the reminder is set for this evening, or tomorrow morning
// when the evening has gone: a time to be reminded, not a claim about
// what the caller said.
func followUpTime(raw string, now time.Time) time.Time {
	raw = strings.TrimSpace(raw)
	for _, layout := range []string{time.RFC3339, "2006-01-02T15:04:05", "2006-01-02T15:04", "2006-01-02 15:04"} {
		var t time.Time
		var err error
		if layout == time.RFC3339 {
			t, err = time.Parse(layout, raw)
		} else {
			t, err = time.ParseInLocation(layout, raw, now.Location())
		}
		if err == nil && t.After(now) && t.Before(now.Add(90*24*time.Hour)) {
			return t
		}
	}
	evening := time.Date(now.Year(), now.Month(), now.Day(), 18, 0, 0, 0, now.Location())
	if evening.After(now.Add(30 * time.Minute)) {
		return evening
	}
	return time.Date(now.Year(), now.Month(), now.Day()+1, 9, 0, 0, 0, now.Location())
}
