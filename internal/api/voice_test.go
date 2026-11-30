package api

import (
	"bytes"
	"context"
	"errors"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/ai"
)

// fakeAI stands in for every model. It answers from what the test set.
type fakeAI struct {
	proposal ai.Proposal
	verdicts map[string]ai.Verdict // keyed by a phrase in the caller's words
	err      error
	heard    []byte
	spoken   []string
	known    ai.Known
}

func (f *fakeAI) Transcribe(_ context.Context, audio []byte, _ string) (string, error) {
	f.heard = audio
	return "no loan calls", f.err
}

func (f *fakeAI) Speak(_ context.Context, text, voice string) ([]byte, string, error) {
	f.spoken = append(f.spoken, voice+": "+text)
	return []byte("MP3"), "audio/mpeg", f.err
}

func (f *fakeAI) Interpret(_ context.Context, _ string, known ai.Known) (ai.Proposal, error) {
	f.known = known
	return f.proposal, f.err
}

func (f *fakeAI) Classify(_ context.Context, lines []ai.Line) (ai.Verdict, error) {
	if f.err != nil {
		return ai.Verdict{}, f.err
	}
	var said strings.Builder
	for _, l := range lines {
		if l.Speaker == "caller" {
			said.WriteString(l.Text + " ")
		}
	}
	for phrase, v := range f.verdicts {
		if strings.Contains(said.String(), phrase) {
			return v, nil
		}
	}
	return ai.Verdict{}, nil
}

func (f *fakeAI) Version() string { return "fake-1" }

func withAI(t *testing.T) (*harness, *fakeAI) {
	h := newHarness(t)
	f := &fakeAI{}
	h.api.Transcriber, h.api.Speaker, h.api.Interpreter, h.api.Guard = f, f, f, f
	return h, f
}

func (h *harness) interpret(f *fakeAI, actions ...ai.Action) map[string]any {
	h.t.Helper()
	f.proposal = ai.Proposal{Actions: actions}
	return h.must(http.StatusOK, http.MethodPost, "/v1/voice/interpret", map[string]any{"text": "anything"})
}

func (h *harness) confirm(reply map[string]any) {
	h.t.Helper()
	if reply["kind"] != "confirm" {
		h.t.Fatalf("not ready to confirm: %v", reply)
	}
	h.must(http.StatusOK, http.MethodPost, "/v1/voice/confirm", map[string]any{"id": reply["id"]})
}

func TestWithoutKeysTheVoiceRoutesSayTheyAreNotSetUp(t *testing.T) {
	h := newHarness(t)
	for _, path := range []string{"/v1/voice/transcribe", "/v1/voice/interpret", "/v1/voice/speak"} {
		if rec, _ := h.do("app", http.MethodPost, path, map[string]any{"text": "hello"}); rec.Code != http.StatusServiceUnavailable {
			t.Errorf("%s = %d, want 503", path, rec.Code)
		}
	}
	// And the home screen offers no spoken digest.
	h.handle("+919000000020", nil, map[string]any{"category": "work", "gist": "About the review"})
	digest := h.get("/v1/home")["digests"].([]any)[0].(map[string]any)
	if _, has := digest["audio"]; has {
		t.Errorf("a spoken digest was offered with no speech service")
	}
}

func TestARecordingIsTranscribedAndNotKept(t *testing.T) {
	h, f := withAI(t)
	var buf bytes.Buffer
	form := multipart.NewWriter(&buf)
	part, _ := form.CreateFormFile("audio", "say.m4a")
	_, _ = part.Write([]byte("AUDIO"))
	_ = form.Close()
	req := httptest.NewRequest(http.MethodPost, "/v1/voice/transcribe", &buf)
	req.Header.Set("Authorization", "Bearer app-secret")
	req.Header.Set("Content-Type", form.FormDataContentType())
	rec := httptest.NewRecorder()
	h.mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "no loan calls") {
		t.Fatalf("transcribe = %d %s", rec.Code, rec.Body)
	}
	if string(f.heard) != "AUDIO" {
		t.Errorf("the recogniser heard %q", f.heard)
	}
}

func TestNothingChangesUntilTheUserSaysYes(t *testing.T) {
	h, f := withAI(t)
	before := len(h.list("/v1/rules"))
	reply := h.interpret(f, ai.Action{Kind: ai.DeclineCategory, Categories: []string{"recruiter"}, Sentence: "I'll decline recruiter calls."})
	if got := reply["readBack"].([]any); len(got) != 1 || got[0] != "I'll decline recruiter calls." {
		t.Fatalf("read-back = %v", got)
	}
	if len(h.list("/v1/rules")) != before {
		t.Fatalf("a rule was made before the user confirmed")
	}
	// The model is told who is saved, by name only.
	if len(f.known.People) != 4 || strings.ContainsAny(strings.Join(f.known.People, ""), "+0123456789") {
		t.Errorf("the model was given %v", f.known.People)
	}

	h.confirm(reply)
	rules := h.list("/v1/rules")
	if len(rules) != before+1 || rules[0]["sentence"] != "I'll decline recruiter calls." || rules[0]["source"] != "said" {
		t.Fatalf("rules = %v", rules)
	}
	// It decides the next call.
	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919000000021"})
	_, d := h.do("agent", http.MethodPost, "/internal/calls/"+start["call_id"].(string)+"/decide", map[string]any{"category": "recruiter"})
	if d["action"] != "decline" {
		t.Errorf("a recruiter is now %v, want decline", d["action"])
	}
	// A yes cannot be used twice.
	h.must(http.StatusNotFound, http.MethodPost, "/v1/voice/confirm", map[string]any{"id": reply["id"]})
}

func TestOneSentenceCanChangeSeveralThings(t *testing.T) {
	h, f := withAI(t)
	h.confirm(h.interpret(f,
		ai.Action{Kind: ai.SetPriority, Person: "rahul", Priority: true},
		ai.Action{Kind: ai.Quiet, Minutes: 120, Sentence: "I'll keep it quiet for 2 hours."},
		ai.Action{Kind: ai.AllowCategory, Categories: []string{"recruiter"}, Days: 30, Sentence: "I'll let recruiters leave their details for 30 days."},
		ai.Action{Kind: ai.CustomMessage, Group: "clients", Text: "Rohan is back on Monday.", Do: "take_message"},
		ai.Action{Kind: ai.Fact, Section: "expected", Text: "You're expecting a call from the plumber.", Sentence: "I'll remember you're expecting the plumber."},
	))
	if n := len(h.get("/v1/people")["priority"].([]any)); n != 3 {
		t.Errorf("priority people = %d, want 3", n)
	}
	quiet, _ := h.get("/v1/home")["quiet"].(map[string]any)
	if quiet == nil || quiet["until"] != iso(now.Add(2*time.Hour)) {
		t.Errorf("quiet = %v", quiet)
	}
	var allow map[string]any
	for _, r := range h.list("/v1/rules") {
		if strings.Contains(r["sentence"].(string), "recruiters") {
			allow = r
		}
	}
	if allow == nil || allow["expiresAt"] != iso(now.Add(30*24*time.Hour)) {
		t.Errorf("the interest has no end: %v", allow)
	}
	facts := h.get("/v1/knowledge")["facts"].([]any)
	if len(facts) != 1 || facts[0].(map[string]any)["section"] != "expected" {
		t.Fatalf("facts = %v", facts)
	}
	// The client's message is what the agent is told to say.
	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919876511223"})
	d := start["decision"].(map[string]any)
	if d["action"] != "deliver_custom_message" || d["text"] != "Rohan is back on Monday." {
		t.Errorf("a client hears %v", d)
	}
	if expected := start["expected"].([]any); len(expected) != 1 {
		t.Errorf("the agent was not told what is expected: %v", start["expected"])
	}
	// Forgetting a fact.
	h.must(http.StatusNoContent, http.MethodDelete, "/v1/facts/"+facts[0].(map[string]any)["id"].(string), nil)
	if len(h.get("/v1/knowledge")["facts"].([]any)) != 0 {
		t.Errorf("the fact was not forgotten")
	}
}

func TestAnAmbiguousNameIsAskedAboutOnce(t *testing.T) {
	h, f := withAI(t)
	// "Kumar" could be two people once Priya is not the only one: use a
	// word both names share.
	reply := h.interpret(f, ai.Action{Kind: ai.PersonRule, Person: "a", Do: "decline", Sentence: "I'll decline their calls."})
	if reply["kind"] != "choose" {
		t.Fatalf("reply = %v", reply)
	}
	options := reply["options"].([]any)
	if len(options) < 2 {
		t.Fatalf("options = %v", options)
	}
	first := options[0].(map[string]any)
	if n := first["number"].(string); !strings.Contains(n, "•••") {
		t.Errorf("the option shows a whole number: %s", n)
	}
	// Confirming before answering is refused.
	if rec, _ := h.do("app", http.MethodPost, "/v1/voice/confirm", map[string]any{"id": reply["id"]}); rec.Code != http.StatusConflict {
		t.Errorf("confirm before choosing = %d", rec.Code)
	}
	// The pending proposal is gone after a refused confirm: ask again.
	reply = h.interpret(f, ai.Action{Kind: ai.PersonRule, Person: "a", Do: "decline", Sentence: "I'll decline their calls."})
	h.must(http.StatusBadRequest, http.MethodPost, "/v1/voice/choose", map[string]any{"id": reply["id"], "optionId": "nobody"})
	chosen := h.must(http.StatusOK, http.MethodPost, "/v1/voice/choose", map[string]any{"id": reply["id"], "optionId": first["id"]})
	h.confirm(chosen)
	if rules := h.list("/v1/rules"); rules[0]["sentence"] != "I'll decline their calls." || rules[0]["section"] != "decline" {
		t.Errorf("rules = %v", rules[0])
	}
}

func TestWhatTheServerRefusesWhateverTheModelProposes(t *testing.T) {
	h, f := withAI(t)
	cases := map[string]ai.Action{
		"someone not saved":   {Kind: ai.SetPriority, Person: "Zubin", Priority: true},
		"a secret to say":     {Kind: ai.CustomMessage, Group: "family", Text: "The OTP is 482913"},
		"a secret to keep":    {Kind: ai.Fact, Section: "routines", Text: "My ATM PIN is 4829"},
		"quiet without end":   {Kind: ai.Quiet, Minutes: 100000},
		"a kind it lacks":     {Kind: "transfer_money"},
		"no category":         {Kind: ai.DeclineCategory, Categories: []string{"aliens"}},
		"a message to nobody": {Kind: ai.CustomMessage, Text: "Hello"},
	}
	before := len(h.list("/v1/rules"))
	for name, action := range cases {
		if reply := h.interpret(f, action); reply["kind"] != "refusal" || reply["text"] == "" || reply["reason"] == "" {
			t.Errorf("%s: %v", name, reply)
		}
	}
	if len(h.list("/v1/rules")) != before || len(h.get("/v1/knowledge")["facts"].([]any)) != 0 {
		t.Errorf("something was changed by a refused request")
	}
	// The model's own refusal is passed on, and an empty answer is "unclear".
	f.proposal = ai.Proposal{Refusal: "I won't share OTPs.", Reason: "They are secret."}
	if reply := h.must(http.StatusOK, http.MethodPost, "/v1/voice/interpret", map[string]any{"text": "x"}); reply["kind"] != "refusal" || reply["text"] != "I won't share OTPs." {
		t.Errorf("model refusal = %v", reply)
	}
	if reply := h.interpret(f); reply["kind"] != "unclear" {
		t.Errorf("nothing proposed = %v", reply)
	}
	h.must(http.StatusBadRequest, http.MethodPost, "/v1/voice/interpret", map[string]any{"text": strings.Repeat("x", 601)})
	f.err = errors.New("vendor down: my OTP is 482913")
	if rec, _ := h.do("app", http.MethodPost, "/v1/voice/interpret", map[string]any{"text": "x"}); rec.Code != http.StatusBadGateway || strings.Contains(rec.Body.String(), "482913") {
		t.Errorf("vendor failure = %d %s", rec.Code, rec.Body)
	}
}

func TestSpeechUsesTheChosenVoice(t *testing.T) {
	h, f := withAI(t)
	rec, _ := h.do("app", http.MethodPost, "/v1/voice/speak", map[string]any{"text": "Done."})
	if rec.Code != http.StatusOK || rec.Body.String() != "MP3" || rec.Header().Get("Content-Type") != "audio/mpeg" {
		t.Fatalf("speak = %d %q", rec.Code, rec.Body)
	}
	h.must(http.StatusOK, http.MethodPatch, "/v1/settings", map[string]any{"voiceId": "hi-vikram"})
	h.do("app", http.MethodPost, "/v1/voice/speak", map[string]any{"text": "Done."})
	if len(f.spoken) != 2 || f.spoken[0] != "woman: Done." || f.spoken[1] != "man: Done." {
		t.Errorf("spoken = %v", f.spoken)
	}
	h.must(http.StatusBadRequest, http.MethodPost, "/v1/voice/speak", map[string]any{"text": " "})
	if rec, _ := h.do("app", http.MethodGet, "/v1/voice/speak?text=Amma+will+always+ring.", nil); rec.Code != http.StatusOK || f.spoken[2] != "man: Amma will always ring." {
		t.Errorf("GET speak = %d %v", rec.Code, f.spoken)
	}
	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919000000022"})
	if start["voice"] != "man" {
		t.Errorf("the agent's voice = %v, want man", start["voice"])
	}
}

func TestTheDigestIsSpokenFromItsStoredLines(t *testing.T) {
	h, f := withAI(t)
	h.must(http.StatusNotFound, http.MethodGet, "/v1/digest/audio", nil)
	h.handle("+919876543210", nil, map[string]any{"category": "family_friends", "gist": "The match is at six"})
	digest := h.get("/v1/home")["digests"].([]any)[0].(map[string]any)
	if audio, _ := digest["audio"].(string); !strings.HasPrefix(audio, "/v1/digest/audio?d=") {
		t.Fatalf("digest = %v", digest)
	}
	rec, _ := h.do("app", http.MethodGet, "/v1/digest/audio", nil)
	if rec.Code != http.StatusOK || rec.Body.String() != "MP3" {
		t.Fatalf("digest audio = %d", rec.Code)
	}
	if got := f.spoken[0]; got != "woman: One call. Rahul: The match is at six." {
		t.Errorf("spoken = %q", got)
	}
}

func TestTheIndependentCheckStopsAScamTheVoiceModelMissed(t *testing.T) {
	h, f := withAI(t)
	f.verdicts = map[string]ai.Verdict{
		"arrested": {Tier: "likely", Signals: []string{"authority", "threat"}},
	}
	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919000000023"})
	id := start["call_id"].(string)
	turn := func(speaker, text string) {
		t.Helper()
		if rec, _ := h.do("agent", http.MethodPost, "/internal/calls/"+id+"/turns", map[string]any{"speaker": speaker, "text": text}); rec.Code != http.StatusNoContent {
			t.Fatalf("turn = %d", rec.Code)
		}
	}
	turn("agent", "May I know what this is about?")
	turn("caller", "This is the police. He will be arrested today.")

	// The voice model says nothing is wrong; the check disagrees and wins.
	_, d := h.do("agent", http.MethodPost, "/internal/calls/"+id+"/decide", map[string]any{"category": "institution", "scam": "none"})
	if d["action"] != "end_as_scam" {
		t.Fatalf("decision = %v, want end_as_scam", d)
	}
	h.do("agent", http.MethodPost, "/internal/calls/"+id+"/finish", map[string]any{"category": "institution", "gist": "Claimed to be the police", "claimed": "The police", "asked_for": "nothing yet"})
	call := h.get("/v1/calls/" + id)
	if call["outcome"] != "scam" || call["scamTier"] != "likely" {
		t.Errorf("call = %v", call)
	}
	if len(h.list("/v1/blocked")) != 1 {
		t.Errorf("the number was not blocked")
	}
}

func TestAnOrdinaryCallIsNotTouchedByTheCheck(t *testing.T) {
	h, _ := withAI(t)
	id := h.handle("+919000000024", []string{"May I know what this is about?", "Parcel hai, gate pe rakh doon?"},
		map[string]any{"category": "delivery", "gist": "Parcel at the gate"})
	if call := h.get("/v1/calls/" + id); call["outcome"] != "message" || call["scamTier"] != nil {
		t.Errorf("call = %v", call)
	}
}

func TestWhenTheCheckIsDownNobodyIsPutThrough(t *testing.T) {
	h, f := withAI(t)
	h.api.PutThrough = true
	f.err = errors.New("down")
	id := h.handle("+919000000025", []string{"May I know what this is about?", "Delivery for Rohan."},
		map[string]any{"category": "delivery", "gist": "A delivery"})
	if out := h.get("/v1/calls/" + id)["outcome"]; out != "message" {
		t.Errorf("outcome with the check down = %v, want message", out)
	}
}

func TestACommitmentBecomesAReminderOnlyOnAYes(t *testing.T) {
	h, _ := withAI(t)
	due := now.Add(26 * time.Hour)
	h.handle("+919876543210", nil, map[string]any{
		"category": "family_friends", "gist": "Wants the documents by tomorrow",
		"follow_up": "Send Rahul the documents", "follow_up_at": iso(due),
	})
	suggested := h.get("/v1/home")["suggestedReminders"].([]any)
	if len(suggested) != 1 {
		t.Fatalf("suggested = %v", suggested)
	}
	s := suggested[0].(map[string]any)
	if s["from"] != "Rahul" || s["text"] != "Send Rahul the documents" || s["at"] != iso(due) {
		t.Errorf("suggestion = %v", s)
	}
	if len(h.list("/v1/reminders")) != 0 {
		t.Fatalf("a reminder was saved by silence")
	}
	rid := s["id"].(string)
	h.must(http.StatusNoContent, http.MethodPatch, "/v1/reminders/"+rid, map[string]any{"action": "save"})
	if _, still := h.get("/v1/home")["suggestedReminders"]; still {
		t.Errorf("still suggested after saving")
	}
	if got := h.list("/v1/reminders"); len(got) != 1 || got[0]["at"] != iso(due) {
		t.Fatalf("reminders = %v", got)
	}
	// "Later" asks again in an hour; "done" removes it; it can be brought back.
	h.must(http.StatusNoContent, http.MethodPatch, "/v1/reminders/"+rid, map[string]any{"action": "later"})
	if got := h.list("/v1/reminders"); got[0]["at"] != iso(now.Add(time.Hour)) {
		t.Errorf("after later = %v", got)
	}
	h.must(http.StatusNoContent, http.MethodPatch, "/v1/reminders/"+rid, map[string]any{"action": "done"})
	if len(h.list("/v1/reminders")) != 0 {
		t.Errorf("done reminder still listed")
	}
	h.must(http.StatusNoContent, http.MethodPatch, "/v1/reminders/"+rid, map[string]any{"action": "restore"})
	if len(h.list("/v1/reminders")) != 1 {
		t.Errorf("restore did not bring it back")
	}
	h.must(http.StatusBadRequest, http.MethodPatch, "/v1/reminders/"+rid, map[string]any{"action": "explode"})
	h.must(http.StatusNotFound, http.MethodPatch, "/v1/reminders/nope", map[string]any{"action": "later"})
}

func TestNoReminderFromAScamADeclineOrASecret(t *testing.T) {
	h, _ := withAI(t)
	h.handle("+919000000026", nil, map[string]any{"category": "institution", "scam": "likely", "gist": "x", "follow_up": "Pay the fine"})
	h.handle("+919000000027", nil, map[string]any{"category": "sales", "gist": "x", "follow_up": "Call back about the loan"})
	h.handle("+919000000028", nil, map[string]any{"category": "work", "gist": "x", "follow_up": "Tell them the OTP 482913"})
	if s, has := h.get("/v1/home")["suggestedReminders"]; has {
		t.Errorf("suggested = %v", s)
	}
}

func TestAFollowUpWithNoTimeIsSetForThisEveningOrTomorrowMorning(t *testing.T) {
	morning := time.Date(2026, 11, 29, 11, 0, 0, 0, time.UTC)
	if got := followUpTime("", morning); got != time.Date(2026, 11, 29, 18, 0, 0, 0, time.UTC) {
		t.Errorf("from the morning = %v", got)
	}
	night := time.Date(2026, 11, 29, 21, 0, 0, 0, time.UTC)
	if got := followUpTime("yesterday-ish", night); got != time.Date(2026, 11, 30, 9, 0, 0, 0, time.UTC) {
		t.Errorf("from the night = %v", got)
	}
	if got := followUpTime("2026-11-30T15:30", morning); got != time.Date(2026, 11, 30, 15, 30, 0, 0, time.UTC) {
		t.Errorf("a given time = %v", got)
	}
	// A time already past is not used.
	if got := followUpTime("2026-11-28T15:30", morning); got.Before(morning) {
		t.Errorf("a past time was kept: %v", got)
	}
}

func TestANameCanBeSpeltTheWayItSounds(t *testing.T) {
	h, f := withAI(t)
	h.must(http.StatusOK, http.MethodPatch, "/v1/settings", map[string]any{"userName": "Neevesh", "spokenName": "Nee-vaysh"})
	if got := h.get("/v1/settings"); got["userName"] != "Neevesh" || got["spokenName"] != "Nee-vaysh" {
		t.Fatalf("settings = %v", got)
	}
	// The agent says it the way it sounds; the app still shows the spelling.
	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919000000040"})
	if name := start["user"].(map[string]any)["name"]; name != "Nee-vaysh" {
		t.Errorf("the agent says %v", name)
	}
	// A new name drops the old way of saying it.
	h.must(http.StatusOK, http.MethodPatch, "/v1/settings", map[string]any{"userName": "Arjun"})
	if _, kept := h.get("/v1/settings")["spokenName"]; kept {
		t.Errorf("the old pronunciation was kept for a new name")
	}
	_, start = h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919000000041"})
	if name := start["user"].(map[string]any)["name"]; name != "Arjun" {
		t.Errorf("the agent says %v", name)
	}
	// A voice can be heard before it is chosen.
	h.do("app", http.MethodGet, "/v1/voice/speak?text=Hello&voice=man", nil)
	h.do("app", http.MethodGet, "/v1/voice/speak?text=Hello&voice=robot", nil)
	if len(f.spoken) != 2 || f.spoken[0] != "man: Hello" || f.spoken[1] != "woman: Hello" {
		t.Errorf("spoken = %v", f.spoken)
	}
}

func TestSpeechIsServedTheWayAPhonePlayerAsksForIt(t *testing.T) {
	h, f := withAI(t)
	get := func(byteRange string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodGet, "/v1/voice/speak?text=Hello+there", nil)
		req.Header.Set("Authorization", "Bearer app-secret")
		if byteRange != "" {
			req.Header.Set("Range", byteRange)
		}
		rec := httptest.NewRecorder()
		h.mux.ServeHTTP(rec, req)
		return rec
	}
	// The whole clip comes with its length.
	whole := get("")
	if whole.Code != http.StatusOK || whole.Header().Get("Content-Length") != "3" || whole.Header().Get("Accept-Ranges") != "bytes" {
		t.Errorf("whole = %d %v", whole.Code, whole.Header())
	}
	// A player first asks for the first two bytes, then the rest.
	part := get("bytes=0-1")
	if part.Code != http.StatusPartialContent || part.Body.String() != "MP" || part.Header().Get("Content-Range") != "bytes 0-1/3" {
		t.Errorf("part = %d %q %v", part.Code, part.Body, part.Header())
	}
	// Three requests, and the words went to the speech service once.
	if len(f.spoken) != 1 {
		t.Errorf("spoken %d times, want 1", len(f.spoken))
	}
	// A failure is not remembered.
	f.err = errors.New("down")
	if rec, _ := h.do("app", http.MethodGet, "/v1/voice/speak?text=Something+new", nil); rec.Code != http.StatusBadGateway {
		t.Errorf("failure = %d", rec.Code)
	}
	f.err = nil
	if rec, _ := h.do("app", http.MethodGet, "/v1/voice/speak?text=Something+new", nil); rec.Code != http.StatusOK {
		t.Errorf("after recovering = %d", rec.Code)
	}
}

func TestTheDigestListsEachCallWithItsTime(t *testing.T) {
	h, _ := withAI(t)
	h.handle("+919876543210", nil, map[string]any{"category": "family_friends", "gist": "The match is at six"})
	h.api.Now = func() time.Time { return now.Add(10 * time.Minute) }
	h.handle("+919000000050", nil, map[string]any{"category": "work", "gist": "About the invoice", "message": "Call me", "caller_name": "Sunita"})
	h.api.Now = func() time.Time { return now.Add(20 * time.Minute) }
	h.handle("+919000000051", nil, map[string]any{"category": "sales", "gist": "A loan offer"})
	h.api.Now = func() time.Time { return now.Add(30 * time.Minute) }
	h.handle("+919000000052", nil, map[string]any{"category": "institution", "scam": "likely", "gist": "x", "claimed": "To be the police"})
	h.api.Now = func() time.Time { return now.Add(40 * time.Minute) }
	h.handle("", nil, map[string]any{})

	calls := h.get("/v1/home")["digests"].([]any)[0].(map[string]any)["calls"].([]any)
	if len(calls) != 5 {
		t.Fatalf("calls = %d, want every call", len(calls))
	}
	want := []struct{ who, text, tone, at string }{
		{"Unknown caller", "Left no message.", "", iso(now.Add(40 * time.Minute))},
		{"+91 90••• 0052", "Claimed to be the police. I ended the call.", "scam", iso(now.Add(30 * time.Minute))},
		{"+91 90••• 0051", "A loan offer. Declined.", "declined", iso(now.Add(20 * time.Minute))},
		{"Sunita", "About the invoice.", "", iso(now.Add(10 * time.Minute))},
		{"Rahul Mehta", "The match is at six.", "", iso(now)},
	}
	for i, w := range want {
		c := calls[i].(map[string]any)
		tone, _ := c["tone"].(string)
		if c["who"] != w.who || c["text"] != w.text || tone != w.tone || c["at"] != w.at {
			t.Errorf("call %d = %v, want %+v", i, c, w)
		}
	}
}

func TestAFullDigestIsSpokenAsOneOverview(t *testing.T) {
	h, f := withAI(t)
	h.handle("+919876543210", nil, map[string]any{"category": "family_friends", "gist": "The match is at six"})
	h.api.Now = func() time.Time { return now.Add(10 * time.Minute) }
	h.handle("+919000000050", nil, map[string]any{"category": "work", "gist": "About the invoice", "message": "Call me", "caller_name": "Sunita"})
	h.api.Now = func() time.Time { return now.Add(20 * time.Minute) }
	h.handle("+919000000051", nil, map[string]any{"category": "sales", "gist": "A loan offer"})
	h.api.Now = func() time.Time { return now.Add(30 * time.Minute) }
	h.handle("+919000000052", nil, map[string]any{"category": "institution", "scam": "likely", "gist": "x", "claimed": "To be the police"})
	h.api.Now = func() time.Time { return now.Add(40 * time.Minute) }
	h.handle("", nil, map[string]any{})

	if rec, _ := h.do("app", http.MethodGet, "/v1/digest/audio", nil); rec.Code != http.StatusOK {
		t.Fatalf("digest audio = %d", rec.Code)
	}
	want := "woman: You had 5 calls today. One scam call was stopped. Sunita: About the invoice. " +
		"Rahul: The match is at six. One caller left no message. One call was declined."
	if got := f.spoken[len(f.spoken)-1]; got != want {
		t.Errorf("\n got %q\nwant %q", got, want)
	}
}

func TestSpokenDigestWording(t *testing.T) {
	msg := func(who, text string) digestCallJSON {
		return digestCallJSON{Who: who, Text: text, named: !strings.HasPrefix(who, "+")}
	}
	for _, tc := range []struct {
		calls []digestCallJSON
		want  string
	}{
		{[]digestCallJSON{msg("Amma", "Call her back about lunch."), msg("+91 90••• 0001", "A parcel comes tomorrow."), {Tone: "scam"}, {Tone: "scam"}},
			"You had 4 calls today. Two scam calls were stopped. Amma: Call her back about lunch. A parcel comes tomorrow."},
		{[]digestCallJSON{msg("Priya Sharma", "Needs the quote."), {Tone: "declined"}, {Tone: "declined"}},
			"You had 3 calls today. Priya: Needs the quote. Two calls were declined."},
		// Only the newest four messages are said in full.
		{[]digestCallJSON{msg("A", "1."), msg("B", "2."), msg("C", "3."), msg("D", "4."), msg("E", "5."), msg("F", "6.")},
			"You had 6 calls today. A: 1. B: 2. C: 3. D: 4. Two more callers left messages."},
	} {
		if got := SpokenDigest(nil, tc.calls); got != tc.want {
			t.Errorf("\n got %q\nwant %q", got, tc.want)
		}
	}
	// One or two calls are short enough to read out as they are.
	if got := SpokenDigest([]string{"One call.", "Rahul: The match is at six."}, []digestCallJSON{msg("Rahul Mehta", "x")}); got != "One call. Rahul: The match is at six." {
		t.Errorf("a short digest = %q", got)
	}
}
