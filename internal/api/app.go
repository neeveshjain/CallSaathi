package api

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/httpx"
	"github.com/neeveshjain/CallSaathi/internal/policy"
	"github.com/neeveshjain/CallSaathi/internal/store"
)

// The JSON here is exactly what mobile/src/api/types.ts declares.

type callJSON struct {
	ID           string `json:"id"`
	At           string `json:"at"`
	CallerName   string `json:"callerName,omitempty"`
	CallerNumber string `json:"callerNumber,omitempty"`
	Outcome      string `json:"outcome"`
	ScamTier     string `json:"scamTier,omitempty"`
	Category     string `json:"category,omitempty"`
	Gist         string `json:"gist,omitempty"`
	DurationSec  int    `json:"durationSec"`
	// Audio is the path of the recording on this server, when one was kept.
	Audio string   `json:"audio,omitempty"`
	Flags []string `json:"flags"`
}

type segmentJSON struct {
	Text string `json:"text"`
}

type turnJSON struct {
	Speaker  string        `json:"speaker"`
	Segments []segmentJSON `json:"segments"`
}

type messageJSON struct {
	Who                string  `json:"who,omitempty"`
	Body               string  `json:"body,omitempty"`
	When               *string `json:"when,omitempty"`
	CallbackNumber     string  `json:"callbackNumber,omitempty"`
	CallbackSameNumber bool    `json:"callbackSameNumber,omitempty"`
}

type scamJSON struct {
	Claimed      string  `json:"claimed"`
	AskedFor     string  `json:"askedFor"`
	BlockedUntil *string `json:"blockedUntil,omitempty"`
}

type callDetailJSON struct {
	callJSON
	CallerLabel  string       `json:"callerLabel"`
	UserLanguage string       `json:"userLanguage"`
	Message      *messageJSON `json:"message,omitempty"`
	Transcript   []turnJSON   `json:"transcript,omitempty"`
	Scam         *scamJSON    `json:"scam,omitempty"`
}

func toCallJSON(c store.Call) callJSON {
	j := callJSON{
		ID:           c.ID,
		At:           iso(c.StartedAt),
		CallerName:   c.ContactName,
		CallerNumber: c.CallerNumber,
		Outcome:      string(c.Outcome),
		ScamTier:     string(c.ScamTier),
		Gist:         c.Gist,
		DurationSec:  int(c.Duration.Seconds()),
		Flags:        []string{},
	}
	// The app draws one category specially: sales.
	if c.Category == policy.Sales {
		j.Category = "sales"
	}
	if c.Recording != "" {
		j.Audio = "/v1/calls/" + c.ID + "/recording"
	}
	if c.Degraded {
		j.Flags = append(j.Flags, "degraded")
	}
	return j
}

var languageNames = map[string]string{
	"hi": "Hindi", "hinglish": "Hinglish", "en": "English",
}

func (a *API) calls(w http.ResponseWriter, r *http.Request) {
	calls, err := a.Store.Calls(r.Context(), 200)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	out := make([]callJSON, 0, len(calls))
	for _, c := range calls {
		out = append(out, toCallJSON(c))
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (a *API) call(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	d, err := a.Store.Call(ctx, r.PathValue("id"))
	if err != nil {
		a.fail(w, r, err)
		return
	}
	user, err := a.Store.User(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	out := callDetailJSON{
		callJSON:     toCallJSON(d.Call),
		CallerLabel:  "Caller",
		UserLanguage: languageNames[user.Language],
	}
	if out.UserLanguage == "" {
		out.UserLanguage = "English"
	}
	if d.ContactName != "" {
		out.CallerLabel = firstName(d.ContactName)
	} else if d.Message != nil && d.Message.Caller != "" {
		out.CallerLabel = firstName(d.Message.Caller)
	}
	for _, t := range d.Turns {
		out.Transcript = append(out.Transcript, turnJSON{Speaker: t.Speaker, Segments: []segmentJSON{{Text: t.Text}}})
	}
	if m := d.Message; m != nil {
		who := m.Caller
		if who == "" {
			who = d.ContactName
		}
		out.Message = &messageJSON{
			Who:                who,
			Body:               m.Body,
			When:               isoPtr(m.Deadline),
			CallbackNumber:     m.CallbackNumber,
			CallbackSameNumber: m.CallbackNumber == "" && d.CallerNumber != "",
		}
	}
	if d.ScamTier != policy.NoScam {
		scam := &scamJSON{Claimed: d.ScamClaimed, AskedFor: d.ScamAskedFor}
		if d.CallerNumber != "" {
			if b, err := a.Store.BlockFor(ctx, d.CallerNumber, a.now()); err == nil {
				scam.BlockedUntil = isoPtr(b.ExpiresAt)
			}
		}
		out.Scam = scam
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (a *API) deleteCall(w http.ResponseWriter, r *http.Request) {
	if err := a.Store.DeleteCall(r.Context(), r.PathValue("id")); err != nil {
		a.fail(w, r, err)
		return
	}
	a.removeRecording(r.PathValue("id"))
	w.WriteHeader(http.StatusNoContent)
}

type receiptJSON struct {
	RuleID   string `json:"ruleId"`
	Sentence string `json:"sentence"`
}

func firstName(name string) string {
	if i := strings.IndexByte(name, ' '); i > 0 {
		return name[:i]
	}
	return name
}

// mask shows an Indian number as "+91 98••• 4471", as the app does.
func mask(e164 string) string {
	if strings.HasPrefix(e164, "+91") && len(e164) == 13 {
		return "+91 " + e164[3:5] + "••• " + e164[9:]
	}
	return e164
}

// whoIs names a caller for a sentence: a first name, or a masked number.
func whoIs(c store.Call) string {
	if c.ContactName != "" {
		return firstName(c.ContactName)
	}
	if c.CallerNumber != "" {
		return mask(c.CallerNumber)
	}
	return "this number"
}

// A caller with no number cannot be given a rule: there is nothing to match.
func (a *API) numberedCall(w http.ResponseWriter, r *http.Request) (store.Call, bool) {
	d, err := a.Store.Call(r.Context(), r.PathValue("id"))
	if err != nil {
		a.fail(w, r, err)
		return store.Call{}, false
	}
	if d.CallerNumber == "" {
		httpx.Error(w, http.StatusUnprocessableEntity, "number_withheld")
		return store.Call{}, false
	}
	return d.Call, true
}

// correct turns "what should I have done?" into a rule for that number
// (SCR-10). "It was a scam" becomes a 30-day block instead.
func (a *API) correct(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Outcome string `json:"outcome"`
	}
	if !decode(w, r, &body) {
		return
	}
	c, ok := a.numberedCall(w, r)
	if !ok {
		return
	}
	ctx, who, now := r.Context(), whoIs(c), a.now()

	if policy.Outcome(body.Outcome) == policy.Scam {
		until := now.Add(30 * 24 * time.Hour)
		b, err := a.Store.AddBlock(ctx, c.CallerNumber, "scam", now, &until)
		if err != nil {
			a.fail(w, r, err)
			return
		}
		httpx.JSON(w, http.StatusOK, receiptJSON{"block:" + b.ID, "I’ll end calls from " + who})
		return
	}

	var do policy.Action
	var sentence string
	switch policy.Outcome(body.Outcome) {
	case policy.PutThrough:
		do, sentence = policy.AttemptPutThrough, who+" will ring your phone from now on"
	case policy.Message:
		do, sentence = policy.TakeMessage, "I’ll take a message from "+who+" from now on"
	case policy.Callback:
		do, sentence = policy.OfferCallback, "I’ll offer "+who+" a callback time from now on"
	case policy.Declined:
		do, sentence = policy.Decline, "I’ll decline "+who+" from now on"
	default:
		httpx.Error(w, http.StatusBadRequest, "unknown_outcome")
		return
	}
	rule, err := a.Store.CreateRule(ctx, store.Rule{
		Type:      policy.NumberRule,
		Payload:   store.RulePayload{NumberHash: a.Store.Hash(c.CallerNumber), Do: do},
		Sentence:  sentence,
		Source:    "correction",
		CreatedAt: now,
	})
	if err != nil {
		a.fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, receiptJSON{rule.ID, sentence})
}

func (a *API) blockCaller(w http.ResponseWriter, r *http.Request) {
	c, ok := a.numberedCall(w, r)
	if !ok {
		return
	}
	b, err := a.Store.AddBlock(r.Context(), c.CallerNumber, "user", a.now(), nil)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, receiptJSON{"block:" + b.ID, "I’ll decline calls from " + whoIs(c)})
}

// markGenuine clears a flag: the number is allowed again from the next
// call (SCM-9).
func (a *API) markGenuine(w http.ResponseWriter, r *http.Request) {
	c, ok := a.numberedCall(w, r)
	if !ok {
		return
	}
	if err := a.unblock(r, c.CallerNumber); err != nil {
		a.fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, receiptJSON{"genuine:" + c.ID, "I’ll allow " + whoIs(c) + " from now on"})
}

func (a *API) unblockCaller(w http.ResponseWriter, r *http.Request) {
	c, ok := a.numberedCall(w, r)
	if !ok {
		return
	}
	if err := a.unblock(r, c.CallerNumber); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// unblock removes a number's block; having none is not an error.
func (a *API) unblock(r *http.Request, number string) error {
	b, err := a.Store.BlockFor(r.Context(), number, a.now())
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	return a.Store.Unblock(r.Context(), b.ID)
}

type ruleJSON struct {
	ID        string  `json:"id"`
	Section   string  `json:"section"`
	Sentence  string  `json:"sentence"`
	Source    string  `json:"source"`
	SourceAt  string  `json:"sourceAt"`
	State     string  `json:"state"`
	ExpiresAt *string `json:"expiresAt,omitempty"`
}

// sectionOf places a rule under one of the Rules tab's headings.
func sectionOf(r store.Rule) string {
	switch r.Type {
	case policy.CategoryDecline:
		return "decline"
	case policy.CustomMessage:
		return "say"
	case policy.NumberRule:
		if r.Payload.Do == policy.Decline {
			return "decline"
		}
	}
	return "who"
}

func (a *API) rules(w http.ResponseWriter, r *http.Request) {
	rules, err := a.Store.Rules(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	now := a.now()
	out := make([]ruleJSON, 0, len(rules))
	for _, rule := range rules {
		state := "active"
		switch {
		case rule.ExpiresAt != nil && !now.Before(*rule.ExpiresAt):
			state = "expired"
		case !rule.Active:
			state = "paused"
		}
		source := rule.Source
		switch source {
		case "said", "calendar", "noticed", "call", "correction":
		default:
			source = "said"
		}
		out = append(out, ruleJSON{
			ID: rule.ID, Section: sectionOf(rule), Sentence: rule.Sentence, Source: source,
			SourceAt: iso(rule.CreatedAt), State: state, ExpiresAt: isoPtr(rule.ExpiresAt),
		})
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (a *API) patchRule(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Active *bool `json:"active"`
	}
	if !decode(w, r, &body) {
		return
	}
	if body.Active == nil {
		httpx.Error(w, http.StatusBadRequest, "bad_request")
		return
	}
	if err := a.Store.SetRuleActive(r.Context(), r.PathValue("id"), *body.Active); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// deleteRule also undoes the two receipts that are not stored rules: a
// block ("block:<id>") and a cleared flag ("genuine:<call>", nothing to undo).
func (a *API) deleteRule(w http.ResponseWriter, r *http.Request) {
	ruleID := r.PathValue("id")
	var err error
	switch {
	case strings.HasPrefix(ruleID, "genuine:"):
	case strings.HasPrefix(ruleID, "block:"):
		err = a.Store.Unblock(r.Context(), strings.TrimPrefix(ruleID, "block:"))
	default:
		err = a.Store.DeleteRule(r.Context(), ruleID)
	}
	if err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type digestJSON struct {
	ID          string   `json:"id"`
	At          string   `json:"at"`
	Lines       []string `json:"lines"`
	DurationSec int      `json:"durationSec"`
	Played      bool     `json:"played"`
	// Audio is the path of the spoken digest, when speech is configured.
	Audio string `json:"audio,omitempty"`
	// Calls is the same digest one call at a time, newest first, so the
	// app can show each call as its own entry with its time.
	Calls []digestCallJSON `json:"calls"`
}

type digestCallJSON struct {
	ID   string `json:"id"`
	At   string `json:"at"`
	Who  string `json:"who"`
	Text string `json:"text"`
	// Tone is "scam", "declined" or "" for an ordinary call.
	Tone string `json:"tone,omitempty"`
	// named: Who is a person's or business's name, not a number.
	// silent: the caller left nothing.
	named, silent bool
}

// digestCalls says one thing about each call, from what is stored and
// nothing else (SUM-10).
func (a *API) digestCalls(ctx context.Context, calls []store.Call) []digestCallJSON {
	out := make([]digestCallJSON, 0, len(calls))
	for _, c := range calls {
		entry := digestCallJSON{ID: c.ID, At: iso(c.StartedAt), Who: "Unknown caller"}
		switch {
		case c.ContactName != "":
			entry.Who, entry.named = c.ContactName, true
		case c.CallerNumber != "":
			entry.Who = mask(c.CallerNumber)
		}
		// An unsaved caller who gave their name is shown by it.
		if c.ContactName == "" {
			if d, err := a.Store.Call(ctx, c.ID); err == nil && d.Message != nil && d.Message.Caller != "" {
				entry.Who, entry.named = d.Message.Caller, true
			}
		}
		switch {
		case c.Outcome == policy.Scam:
			entry.Tone, entry.Text = "scam", "A scam call was stopped."
			if c.ScamClaimed != "" {
				entry.Text = sentence("Claimed " + strings.ToLower(c.ScamClaimed[:1]) + c.ScamClaimed[1:] + ". I ended the call")
			}
		case c.Outcome == policy.Declined:
			entry.Tone, entry.Text = "declined", "Declined."
			if c.Gist != "" {
				entry.Text = sentence(c.Gist) + " Declined."
			}
		case c.Gist != "":
			entry.Text = sentence(c.Gist)
		default:
			entry.Text, entry.silent = "Left no message.", true
		}
		out = append(out, entry)
	}
	return out
}

type homeJSON struct {
	Status        map[string]string `json:"status"`
	Offline       bool              `json:"offline"`
	Digests       []digestJSON      `json:"digests"`
	Quiet         map[string]string `json:"quiet,omitempty"`
	Suggested     []reminderJSON    `json:"suggestedReminders,omitempty"`
	PriorityNames []string          `json:"priorityNames"`
	// KeysNotSet names the settings whose absence has switched a feature
	// off, so the app can say so instead of failing quietly.
	KeysNotSet []string `json:"keysNotSet,omitempty"`
	// Demo is true when every call and person shown is invented.
	Demo bool `json:"demo,omitempty"`
}

func sentence(s string) string {
	s = strings.TrimSpace(s)
	if s == "" || strings.HasSuffix(s, ".") || strings.HasSuffix(s, "?") {
		return s
	}
	return s + "."
}

// Digest builds today's summary from stored calls, in the fixed order of
// PRODUCT_SPEC: scam alerts first, then messages, then declines as one
// count. It states only what is stored (SUM-10), and returns no lines
// when nothing happened (SUM-1).
func Digest(calls []store.Call) []string {
	if len(calls) == 0 {
		return nil
	}
	var scams, messages []string
	declined := 0
	for _, c := range calls {
		who := c.ContactName
		switch {
		case c.Outcome == policy.Scam:
			line := "A scam call was stopped"
			if c.ScamClaimed != "" {
				line = "A caller claiming " + strings.ToLower(c.ScamClaimed[:1]) + c.ScamClaimed[1:] + " was stopped"
			}
			scams = append(scams, sentence(line))
		case c.Outcome == policy.Declined:
			declined++
		case c.Gist != "":
			if who != "" {
				messages = append(messages, sentence(firstName(who)+": "+c.Gist))
			} else {
				messages = append(messages, sentence(c.Gist))
			}
		}
	}
	count := fmt.Sprintf("%d calls.", len(calls))
	if len(calls) == 1 {
		count = "One call."
	}
	lines := append([]string{count}, scams...)
	lines = append(lines, messages...)
	switch {
	case declined == 1:
		lines = append(lines, "One call declined.")
	case declined > 1:
		lines = append(lines, fmt.Sprintf("%d calls declined.", declined))
	}
	return lines
}

// spokenOverviewFrom is the number of calls from which the spoken digest
// stops reading each call out and gives an overview instead.
const spokenOverviewFrom = 3

// spokenMessages is how many messages the spoken digest says in full
// before it counts the rest, to keep it under 30 seconds (SUM-2).
const spokenMessages = 4

// SpokenDigest is what the digest says aloud. With one or two calls it
// reads them out. With more it gives one overview: how many calls, who
// wanted what, and counts of the calls that were stopped, declined or
// left nothing. It states only what is stored (SUM-10).
func SpokenDigest(lines []string, calls []digestCallJSON) string {
	if len(calls) < spokenOverviewFrom {
		return strings.Join(lines, " ")
	}
	var messages []string
	scams, declined, silent, more := 0, 0, 0, 0
	// Newest first, the order they are listed on the screen.
	for _, c := range calls {
		switch {
		case c.Tone == "scam":
			scams++
		case c.Tone == "declined":
			declined++
		case c.silent:
			silent++
		case len(messages) == spokenMessages:
			more++
		case c.named:
			messages = append(messages, firstName(c.Who)+": "+c.Text)
		default:
			messages = append(messages, c.Text)
		}
	}
	out := []string{fmt.Sprintf("You had %d calls today.", len(calls))}
	if scams > 0 {
		out = append(out, counted(scams, "scam call was stopped", "scam calls were stopped"))
	}
	out = append(out, messages...)
	if more > 0 {
		out = append(out, counted(more, "more caller left a message", "more callers left messages"))
	}
	if silent > 0 {
		out = append(out, counted(silent, "caller left no message", "callers left no message"))
	}
	if declined > 0 {
		out = append(out, counted(declined, "call was declined", "calls were declined"))
	}
	return strings.Join(out, " ")
}

// number says small counts as words, as speech does.
func number(n int) string {
	words := []string{"no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"}
	if n >= 0 && n < len(words) {
		return words[n]
	}
	return strconv.Itoa(n)
}

func counted(n int, one, many string) string {
	if n == 1 {
		return "One " + one + "."
	}
	return upperFirst(number(n)) + " " + many + "."
}

func upperFirst(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}

// spokenSeconds estimates how long text takes to say, for the player to
// show before the audio has loaded.
func spokenSeconds(text string) int {
	return (len(strings.Fields(text))*2 + 4) / 5
}

// callsToday lists the calls handled since midnight, newest first.
func (a *API) callsToday(ctx context.Context) ([]store.Call, error) {
	calls, err := a.Store.Calls(ctx, 200)
	if err != nil {
		return nil, err
	}
	now := a.now()
	midnight := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	var today []store.Call
	for _, c := range calls {
		if !c.StartedAt.Before(midnight) {
			today = append(today, c)
		}
	}
	return today, nil
}

// todaysSpokenDigest is what the digest says aloud, or "" on a day with no calls.
func (a *API) todaysSpokenDigest(ctx context.Context) (string, error) {
	today, err := a.callsToday(ctx)
	if err != nil || len(today) == 0 {
		return "", err
	}
	return SpokenDigest(Digest(today), a.digestCalls(ctx, today)), nil
}

func (a *API) home(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	today, err := a.callsToday(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	now := a.now()
	out := homeJSON{
		Status:        map[string]string{"kind": "answering"},
		Digests:       []digestJSON{},
		PriorityNames: []string{},
	}
	if lines := Digest(today); len(lines) > 0 {
		out.Digests = append(out.Digests, digestJSON{
			// The id changes when a new call arrives, so the app shows it as unplayed.
			ID: "today-" + today[0].ID, At: iso(today[0].StartedAt), Lines: lines,
			Calls: a.digestCalls(ctx, today),
		})
		out.Digests[0].DurationSec = spokenSeconds(SpokenDigest(lines, out.Digests[0].Calls))
		if a.Speaker != nil {
			// The address changes with the digest, so an old one is never replayed.
			out.Digests[0].Audio = "/v1/digest/audio?d=" + today[0].ID
		}
	}
	out.Demo = a.Demo
	if a.Interpreter == nil || a.Speaker == nil {
		out.KeysNotSet = append(out.KeysNotSet, "OPENAI_API_KEY")
	}
	if a.Transcriber == nil {
		out.KeysNotSet = append(out.KeysNotSet, "DEEPGRAM_API_KEY")
	}
	suggested, err := a.Store.Reminders(ctx, "suggested")
	if err != nil {
		a.fail(w, r, err)
		return
	}
	out.Suggested = toReminders(suggested)
	user, err := a.Store.User(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	if user.QuietUntil != nil && now.Before(*user.QuietUntil) {
		out.Quiet = map[string]string{"until": iso(*user.QuietUntil)}
	}
	contacts, err := a.Store.Contacts(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	for _, c := range contacts {
		if c.Priority {
			out.PriorityNames = append(out.PriorityNames, firstName(c.Name))
		}
	}
	httpx.JSON(w, http.StatusOK, out)
}

// forwardingCheck answers "has a call reached the agent since this time?".
// It is how setup proves forwarding works: the user calls their own
// number, declines, and the app waits for this to turn true. A real call
// arriving is the only reliable proof (SET-9).
func (a *API) forwardingCheck(w http.ResponseWriter, r *http.Request) {
	since, err := time.Parse(time.RFC3339, r.URL.Query().Get("since"))
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "bad_since")
		return
	}
	latest, any, err := a.Store.LatestCallStart(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"reached": any && !latest.Before(since)})
}
