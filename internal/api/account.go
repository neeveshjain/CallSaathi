package api

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/httpx"
	"github.com/neeveshjain/CallSaathi/internal/phone"
	"github.com/neeveshjain/CallSaathi/internal/policy"
	"github.com/neeveshjain/CallSaathi/internal/store"
)

// ---------- people ----------

type personJSON struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Relationship string `json:"relationship,omitempty"`
	NumberCount  int    `json:"numberCount"`
	Group        string `json:"group,omitempty"`
	// Priority is sent only in the list of everyone (allPeople).
	Priority bool `json:"priority,omitempty"`
}

type groupJSON struct {
	Key   string `json:"key"`
	Count int    `json:"count"`
}

var groupKeys = []string{"family", "friends", "work", "clients", "services"}

func validGroup(g string) bool {
	for _, k := range groupKeys {
		if k == g {
			return true
		}
	}
	return false
}

// people lists the priority contacts and how many people sit in each group.
func (a *API) people(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	contacts, err := a.Store.Contacts(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	blocks, err := a.Store.Blocks(ctx, a.now())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	counts := map[string]int{}
	priority := []personJSON{}
	for _, c := range contacts {
		group := ""
		if len(c.Groups) > 0 && validGroup(c.Groups[0]) {
			group = c.Groups[0]
		}
		if group == "" {
			counts["everyone_else"]++
		} else {
			counts[group]++
		}
		if c.Priority {
			priority = append(priority, personJSON{
				ID: c.ID, Name: c.Name, Relationship: c.Relation, NumberCount: len(c.Numbers), Group: group,
			})
		}
	}
	groups := []groupJSON{}
	for _, k := range append(append([]string{}, groupKeys...), "everyone_else") {
		groups = append(groups, groupJSON{k, counts[k]})
	}
	// What Saathi can see: only the people set up here, or the whole
	// address book once it has been imported.
	scope := "priority"
	if user, err := a.Store.User(ctx); err == nil && strings.Contains(user.Settings, `"`+contactsImportedKey+`":true`) {
		scope = "all"
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"scope": scope, "priority": priority, "groups": groups, "blockedCount": len(blocks),
	})
}

// allPeople lists every saved person by name, for choosing who should
// always get through.
func (a *API) allPeople(w http.ResponseWriter, r *http.Request) {
	contacts, err := a.Store.Contacts(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	out := make([]personJSON, 0, len(contacts))
	for _, c := range contacts {
		group := ""
		if len(c.Groups) > 0 && validGroup(c.Groups[0]) {
			group = c.Groups[0]
		}
		out = append(out, personJSON{
			ID: c.ID, Name: c.Name, Relationship: c.Relation, NumberCount: len(c.Numbers),
			Group: group, Priority: c.Priority,
		})
	}
	sort.SliceStable(out, func(i, j int) bool {
		return strings.ToLower(out[i].Name) < strings.ToLower(out[j].Name)
	})
	httpx.JSON(w, http.StatusOK, out)
}

// contactsImportedKey marks, in the user's stored settings, that the
// phone's address book has been imported at least once.
const contactsImportedKey = "contactsImported"

// The most people one import may carry, and the longest name kept.
const (
	maxImport     = 5000
	maxNameLength = 120
)

// importPeople saves people from the phone's address book, sent by the
// app after the user allowed it. Only names and numbers are accepted.
// Numbers are normalised; one that cannot be is left out, and a person
// with no usable number or no name is skipped.
func (a *API) importPeople(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Contacts []struct {
			Name    string   `json:"name"`
			Numbers []string `json:"numbers"`
		} `json:"contacts"`
	}
	if !decode(w, r, &body) {
		return
	}
	if len(body.Contacts) == 0 || len(body.Contacts) > maxImport {
		httpx.Error(w, http.StatusBadRequest, "bad_request")
		return
	}
	user, err := a.Store.User(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	var people []store.ImportContact
	skipped := 0
	for _, c := range body.Contacts {
		name := strings.Join(strings.Fields(c.Name), " ")
		if r := []rune(name); len(r) > maxNameLength {
			name = string(r[:maxNameLength])
		}
		var numbers []string
		seen := map[string]bool{}
		for _, raw := range c.Numbers {
			n, err := phone.Normalize(raw)
			// The user's own number is not a caller to recognise.
			if err != nil || seen[n] || n == user.MSISDN || n == user.DID {
				continue
			}
			seen[n] = true
			numbers = append(numbers, n)
		}
		if name == "" || len(numbers) == 0 {
			skipped++
			continue
		}
		people = append(people, store.ImportContact{Name: name, Numbers: numbers})
	}
	added, updated, err := a.Store.ImportContacts(r.Context(), people)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	// Remembered, so People says the whole address book has been shared.
	stored := map[string]json.RawMessage{}
	_ = json.Unmarshal([]byte(user.Settings), &stored)
	if _, done := stored[contactsImportedKey]; !done {
		stored[contactsImportedKey] = json.RawMessage("true")
		if settings, err := json.Marshal(stored); err == nil {
			if err := a.Store.SaveSettings(r.Context(), string(settings), user.Name, user.Language); err != nil {
				a.fail(w, r, err)
				return
			}
		}
	}
	// Counts only: no name or number is logged.
	if a.Log != nil {
		a.Log.Info("contacts imported", "added", added, "updated", updated, "skipped", skipped)
	}
	httpx.JSON(w, http.StatusOK, map[string]int{"added": added, "updated": updated, "skipped": skipped})
}

// patchPerson changes whether a person always rings, or which group they
// are in. "everyone_else" takes them out of every group.
func (a *API) patchPerson(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Priority *bool   `json:"priority"`
		Group    *string `json:"group"`
	}
	if !decode(w, r, &body) {
		return
	}
	ctx, personID := r.Context(), r.PathValue("id")
	if body.Priority == nil && body.Group == nil {
		httpx.Error(w, http.StatusBadRequest, "bad_request")
		return
	}
	if body.Group != nil {
		group := *body.Group
		if group == "everyone_else" {
			group = ""
		}
		if group != "" && !validGroup(group) {
			httpx.Error(w, http.StatusBadRequest, "unknown_group")
			return
		}
		if err := a.Store.SetGroup(ctx, personID, group); err != nil {
			a.fail(w, r, err)
			return
		}
	}
	if body.Priority != nil {
		if err := a.Store.SetPriority(ctx, personID, *body.Priority); err != nil {
			a.fail(w, r, err)
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

// blockPerson blocks every number saved for a person, and they stop
// being a priority contact: the two cannot both be true.
func (a *API) blockPerson(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	c, err := a.Store.Contact(ctx, r.PathValue("id"))
	if err != nil {
		a.fail(w, r, err)
		return
	}
	for _, n := range c.Numbers {
		if _, err := a.Store.AddBlock(ctx, n, "user", a.now(), nil); err != nil {
			a.fail(w, r, err)
			return
		}
	}
	if err := a.Store.SetPriority(ctx, c.ID, false); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type blockedJSON struct {
	ID        string  `json:"id"`
	Number    string  `json:"number"`
	Reason    string  `json:"reason"`
	BlockedAt string  `json:"blockedAt"`
	Until     *string `json:"until,omitempty"`
}

func (a *API) blocked(w http.ResponseWriter, r *http.Request) {
	blocks, err := a.Store.Blocks(r.Context(), a.now())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	out := make([]blockedJSON, 0, len(blocks))
	for _, b := range blocks {
		reason := "user"
		if b.Reason == "scam" {
			reason = "scam"
		}
		out = append(out, blockedJSON{b.ID, mask(b.Number), reason, iso(b.CreatedAt), isoPtr(b.ExpiresAt)})
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (a *API) unblockNumber(w http.ResponseWriter, r *http.Request) {
	if err := a.Store.Unblock(r.Context(), r.PathValue("id")); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---------- Do Not Disturb ----------

// MaxQuiet is the longest one Do Not Disturb session may last (DND-8).
const MaxQuiet = 12 * time.Hour

func (a *API) startQuiet(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Until string `json:"until"`
	}
	if !decode(w, r, &body) {
		return
	}
	until, err := time.Parse(time.RFC3339, body.Until)
	now := a.now()
	if err != nil || !until.After(now) || until.After(now.Add(MaxQuiet+time.Minute)) {
		httpx.Error(w, http.StatusBadRequest, "bad_until")
		return
	}
	if err := a.Store.SetQuiet(r.Context(), &until); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *API) endQuiet(w http.ResponseWriter, r *http.Request) {
	if err := a.Store.SetQuiet(r.Context(), nil); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---------- recordings ----------

// recordingPath is where a call's audio lives. The name is built from the
// call id alone, so nothing a client sends can point outside the folder.
func (a *API) recordingPath(callID string) (string, bool) {
	if a.RecordingsDir == "" || callID == "" || strings.ContainsAny(callID, `/\.`) {
		return "", false
	}
	return filepath.Join(a.RecordingsDir, callID+".wav"), true
}

// setRecording is the agent saying it has written a call's audio.
func (a *API) setRecording(w http.ResponseWriter, r *http.Request) {
	callID := r.PathValue("id")
	path, ok := a.recordingPath(callID)
	if !ok {
		httpx.Error(w, http.StatusBadRequest, "bad_request")
		return
	}
	if _, err := os.Stat(path); err != nil {
		httpx.Error(w, http.StatusUnprocessableEntity, "no_file")
		return
	}
	// The user chose to keep no audio: a file that arrives anyway is removed.
	if user, err := a.Store.User(r.Context()); err == nil {
		if audioDays, _ := retention(user); audioDays == 0 {
			_ = os.Remove(path)
			httpx.Error(w, http.StatusConflict, "audio_not_kept")
			return
		}
	}
	if err := a.Store.SetRecording(r.Context(), callID, callID+".wav"); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *API) recording(w http.ResponseWriter, r *http.Request) {
	d, err := a.Store.Call(r.Context(), r.PathValue("id"))
	if err != nil {
		a.fail(w, r, err)
		return
	}
	path, ok := a.recordingPath(d.ID)
	if d.Recording == "" || !ok {
		httpx.Error(w, http.StatusNotFound, "not_found")
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	http.ServeFile(w, r, path)
}

func (a *API) removeRecording(callID string) {
	if path, ok := a.recordingPath(callID); ok {
		_ = os.Remove(path)
	}
}

// deleteRecordings removes every recording and keeps the call log (US-PRV-5).
func (a *API) deleteRecordings(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	files, err := a.Store.Recordings(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	for _, f := range files {
		a.removeRecording(strings.TrimSuffix(f, ".wav"))
	}
	if err := a.Store.ClearRecordings(ctx); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---------- retention ----------

// How long things are kept when the user has not chosen (PRODUCT_SPEC).
const (
	defaultAudioDays      = 30
	defaultTranscriptDays = 90
)

// retention reads the user's two retention choices, in days. 0 means the
// thing is never written to storage at all.
func retention(user store.User) (audioDays, transcriptDays int) {
	audioDays, transcriptDays = defaultAudioDays, defaultTranscriptDays
	var stored struct {
		Audio      *int `json:"audioRetention"`
		Transcript *int `json:"transcriptRetention"`
	}
	_ = json.Unmarshal([]byte(user.Settings), &stored)
	if stored.Audio != nil && *stored.Audio >= 0 {
		audioDays = *stored.Audio
	}
	if stored.Transcript != nil && *stored.Transcript >= 0 {
		transcriptDays = *stored.Transcript
	}
	return audioDays, transcriptDays
}

// Purge deletes recordings and transcripts older than the user chose to
// keep them. It is safe to run at any time and as often as wanted.
func (a *API) Purge(ctx context.Context) error {
	user, err := a.Store.User(ctx)
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	audioDays, transcriptDays := retention(user)
	now := a.now()
	old, err := a.Store.RecordingsBefore(ctx, now.Add(-time.Duration(audioDays)*24*time.Hour))
	if err != nil {
		return err
	}
	for _, callID := range old {
		a.removeRecording(callID)
		if err := a.Store.SetRecording(ctx, callID, ""); err != nil {
			return err
		}
	}
	return a.Store.DeleteTranscriptsBefore(ctx, now.Add(-time.Duration(transcriptDays)*24*time.Hour))
}

// ---------- put-through ----------

// How long the handset is taken to be ringing after a call is handed over.
const ringWindow = 45 * time.Second

// How long after a put-through a second one for the same number is
// refused. A handset that does not answer forwards the call straight back
// to the agent; without this the two would pass it back and forth.
const connectCooldown = 5 * time.Minute

// passthru is Exotel's flow asking, once the agent has left the call,
// "should this caller now be connected to the user?". Yes only for a call
// the rules engine decided to put through moments ago.
func (a *API) passthru(w http.ResponseWriter, r *http.Request) {
	var body struct {
		From string `json:"from"`
	}
	if !decode(w, r, &body) {
		return
	}
	from, _ := phone.Normalize(body.From)
	connect := false
	if a.PutThrough {
		_, err := a.Store.RingingCall(r.Context(), from, a.now().Add(-ringWindow))
		switch {
		case err == nil:
			// With no number from the app there is nobody to ring.
			user, uerr := a.Store.User(r.Context())
			connect = uerr == nil && user.MSISDN != ""
		case !errors.Is(err, store.ErrNotFound):
			a.fail(w, r, err)
			return
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"connect": connect})
}

// dial is Exotel's Connect applet asking which number to ring. It is
// answered only while a call is being put through, and only for that
// call's number, so the user's number is not handed to anyone who asks.
func (a *API) dial(w http.ResponseWriter, r *http.Request) {
	var body struct {
		From string `json:"from"`
	}
	if !decode(w, r, &body) {
		return
	}
	ctx := r.Context()
	from, _ := phone.Normalize(body.From)
	to := ""
	if a.PutThrough {
		if _, err := a.Store.RingingCall(ctx, from, a.now().Add(-ringWindow)); err == nil {
			user, err := a.Store.User(ctx)
			if err != nil {
				a.fail(w, r, err)
				return
			}
			to = user.MSISDN
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"to": to})
}

type incomingJSON struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Relationship string `json:"relationship,omitempty"`
	Reason       string `json:"reason,omitempty"`
	Urgent       bool   `json:"urgent,omitempty"`
}

// incoming is the call being put through right now, if any, so the app
// can show who it is and why before the user answers.
func (a *API) incoming(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	c, err := a.Store.RingingCall(ctx, "", a.now().Add(-ringWindow))
	if errors.Is(err, store.ErrNotFound) {
		httpx.JSON(w, http.StatusOK, nil)
		return
	}
	if err != nil {
		a.fail(w, r, err)
		return
	}
	out := incomingJSON{ID: c.ID, Name: c.ContactName, Reason: c.Gist, Urgent: c.DecidingRule == "order:urgent"}
	if c.ContactID != "" {
		if contact, err := a.Store.Contact(ctx, c.ContactID); err == nil {
			out.Relationship = contact.Relation
		}
	}
	if out.Name == "" {
		out.Name = mask(c.CallerNumber)
	}
	if out.Name == "" {
		out.Name = "Unknown number"
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (a *API) answerIncoming(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Choice string `json:"choice"`
	}
	if !decode(w, r, &body) {
		return
	}
	state := map[string]string{"answer": "answered", "message": "missed"}[body.Choice]
	if state == "" {
		httpx.Error(w, http.StatusBadRequest, "bad_request")
		return
	}
	if err := a.Store.SetConnect(r.Context(), r.PathValue("id"), state, a.now()); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---------- settings, setup, export, account ----------

// settingsOf returns what the app has changed, with the user's name and
// language always present because the agent reads those too.
func settingsOf(user store.User) map[string]any {
	out := map[string]any{}
	_ = json.Unmarshal([]byte(user.Settings), &out)
	out["userName"], out["language"] = user.Name, user.Language
	return out
}

func (a *API) settings(w http.ResponseWriter, r *http.Request) {
	user, err := a.Store.User(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, settingsOf(user))
}

// The settings the app may change. Anything else in a request is ignored:
// the plan and the forwarding state are not the app's to write.
var writableSettings = []string{
	"userName", "language", "callerLanguages", "voiceId",
	"audioRetention", "transcriptRetention", "choices", "rhythm", "paused",
	// How the name is said aloud, when its spelling is said wrongly.
	"spokenName",
}

// spokenName is how the agent should say the user's name: the spelling
// "the way it sounds" when the user gave one, otherwise the name itself.
func spokenName(user store.User) string {
	settings := settingsOf(user)
	if spoken, _ := settings["spokenName"].(string); strings.TrimSpace(spoken) != "" {
		return strings.TrimSpace(spoken)
	}
	return user.Name
}

var languages = map[string]bool{"hi": true, "hinglish": true, "en": true}

func (a *API) patchSettings(w http.ResponseWriter, r *http.Request) {
	var patch map[string]json.RawMessage
	if !decode(w, r, &patch) {
		return
	}
	ctx := r.Context()
	user, err := a.Store.User(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	stored := map[string]json.RawMessage{}
	_ = json.Unmarshal([]byte(user.Settings), &stored)
	name, language := user.Name, user.Language
	for _, key := range writableSettings {
		raw, ok := patch[key]
		if !ok {
			continue
		}
		switch key {
		case "userName":
			var v string
			if json.Unmarshal(raw, &v) != nil || strings.TrimSpace(v) == "" || len(v) > 60 {
				httpx.Error(w, http.StatusBadRequest, "bad_name")
				return
			}
			name = strings.TrimSpace(v)
			// A new name makes the old way of saying it wrong.
			if _, also := patch["spokenName"]; !also {
				delete(stored, "spokenName")
			}
		case "spokenName":
			var v string
			if json.Unmarshal(raw, &v) != nil || len(v) > 60 {
				httpx.Error(w, http.StatusBadRequest, "bad_name")
				return
			}
			if strings.TrimSpace(v) == "" {
				delete(stored, "spokenName")
			} else {
				stored[key] = raw
			}
		case "language":
			var v string
			if json.Unmarshal(raw, &v) != nil || !languages[v] {
				httpx.Error(w, http.StatusBadRequest, "bad_language")
				return
			}
			language = v
		default:
			stored[key] = raw
		}
	}
	body, err := json.Marshal(stored)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	if err := a.Store.SaveSettings(ctx, string(body), name, language); err != nil {
		a.fail(w, r, err)
		return
	}
	user.Settings, user.Name, user.Language = string(body), name, language
	httpx.JSON(w, http.StatusOK, settingsOf(user))
}

func (a *API) setup(w http.ResponseWriter, r *http.Request) {
	user, err := a.Store.User(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"done": user.SetupDone, "hasNumber": user.MSISDN != ""})
}

// putNumber records the user's own mobile number. It comes from the app,
// where the user types it in setup; it is never read from configuration.
func (a *API) putNumber(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Number string `json:"number"`
	}
	if !decode(w, r, &body) {
		return
	}
	number, err := phone.Normalize(body.Number)
	if err != nil || number == "" {
		httpx.Error(w, http.StatusBadRequest, "bad_number")
		return
	}
	if err := a.Store.SetUserNumber(r.Context(), number); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *API) putSetup(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Done *bool `json:"done"`
	}
	if !decode(w, r, &body) {
		return
	}
	if body.Done == nil {
		httpx.Error(w, http.StatusBadRequest, "bad_request")
		return
	}
	if err := a.Store.SetSetupDone(r.Context(), *body.Done); err != nil {
		a.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// export is everything held about the user, as one JSON document
// (US-PRV-6). Recordings are listed by call, not embedded.
func (a *API) export(w http.ResponseWriter, r *http.Request) {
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
	rules, err := a.Store.Rules(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	blocks, err := a.Store.Blocks(ctx, a.now())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	calls, err := a.Store.Calls(ctx, 10000)
	if err != nil {
		a.fail(w, r, err)
		return
	}

	people := []map[string]any{}
	for _, c := range contacts {
		people = append(people, map[string]any{
			"name": c.Name, "relationship": c.Relation, "groups": c.Groups,
			"alwaysRings": c.Priority, "numbers": c.Numbers,
		})
	}
	ruleList := []map[string]any{}
	for _, rule := range rules {
		ruleList = append(ruleList, map[string]any{
			"sentence": rule.Sentence, "source": rule.Source, "createdAt": iso(rule.CreatedAt),
			"active": rule.Active, "expiresAt": isoPtr(rule.ExpiresAt),
		})
	}
	blockList := []map[string]any{}
	for _, b := range blocks {
		blockList = append(blockList, map[string]any{
			"number": b.Number, "reason": b.Reason, "blockedAt": iso(b.CreatedAt), "until": isoPtr(b.ExpiresAt),
		})
	}
	callList := []map[string]any{}
	for _, c := range calls {
		d, err := a.Store.Call(ctx, c.ID)
		if err != nil {
			a.fail(w, r, err)
			return
		}
		entry := map[string]any{
			"at": iso(c.StartedAt), "from": c.CallerNumber, "name": c.ContactName,
			"durationSec": int(c.Duration.Seconds()), "outcome": string(c.Outcome),
			"decidedBy": c.DecidingRule, "summary": c.Gist, "recordingKept": c.Recording != "",
		}
		if c.ScamTier != policy.NoScam {
			entry["scam"] = map[string]string{
				"tier": string(c.ScamTier), "claimed": c.ScamClaimed, "askedFor": c.ScamAskedFor,
			}
		}
		if m := d.Message; m != nil {
			entry["message"] = map[string]any{"from": m.Caller, "body": m.Body, "callbackNumber": m.CallbackNumber}
		}
		transcript := []map[string]string{}
		for _, t := range d.Turns {
			transcript = append(transcript, map[string]string{"speaker": t.Speaker, "text": t.Text})
		}
		entry["transcript"] = transcript
		callList = append(callList, entry)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"exportedAt": iso(a.now()),
		"account":    map[string]any{"name": user.Name, "number": user.MSISDN, "language": user.Language, "settings": settingsOf(user)},
		"people":     people,
		"rules":      ruleList,
		"blocked":    blockList,
		"calls":      callList,
	})
}

// deleteAccount removes the user, every call, rule and recording. The
// prototype has one user and no sign-up, so a fresh demo user is created
// at once and the app returns to setup.
func (a *API) deleteAccount(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	files, err := a.Store.Recordings(ctx)
	if err != nil {
		a.fail(w, r, err)
		return
	}
	if err := a.Store.Reset(ctx); err != nil {
		a.fail(w, r, err)
		return
	}
	for _, f := range files {
		a.removeRecording(strings.TrimSuffix(f, ".wav"))
	}
	if a.Reseed != nil {
		if err := a.Reseed(ctx); err != nil {
			a.fail(w, r, err)
			return
		}
	}
	if a.Log != nil {
		a.Log.Info("account deleted")
	}
	w.WriteHeader(http.StatusNoContent)
}
