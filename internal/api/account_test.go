package api

import (
	"context"
	"net/http"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func (h *harness) get(path string) map[string]any {
	h.t.Helper()
	rec, out := h.do("app", http.MethodGet, path, nil)
	if rec.Code != http.StatusOK {
		h.t.Fatalf("GET %s = %d %s", path, rec.Code, rec.Body)
	}
	return out
}

func (h *harness) must(want int, method, path string, body any) map[string]any {
	h.t.Helper()
	rec, out := h.do("app", method, path, body)
	if rec.Code != want {
		h.t.Fatalf("%s %s = %d %s, want %d", method, path, rec.Code, rec.Body, want)
	}
	return out
}

func personNamed(t *testing.T, people map[string]any, name string) map[string]any {
	t.Helper()
	for _, p := range people["priority"].([]any) {
		if p.(map[string]any)["name"] == name {
			return p.(map[string]any)
		}
	}
	t.Fatalf("no priority person named %s", name)
	return nil
}

func TestPeopleListsPriorityContactsAndGroupCounts(t *testing.T) {
	h := newHarness(t)
	people := h.get("/v1/people")
	if n := len(people["priority"].([]any)); n != 2 {
		t.Fatalf("priority people = %d, want 2", n)
	}
	amma := personNamed(t, people, "Amma")
	if amma["numberCount"] != float64(2) || amma["group"] != "family" || amma["relationship"] != "Mother" {
		t.Errorf("Amma = %v", amma)
	}
	counts := map[string]float64{}
	for _, g := range people["groups"].([]any) {
		g := g.(map[string]any)
		counts[g["key"].(string)] = g["count"].(float64)
	}
	if counts["family"] != 1 || counts["work"] != 1 || counts["friends"] != 1 || counts["clients"] != 1 || counts["services"] != 0 {
		t.Errorf("group counts = %v", counts)
	}
}

func TestAPersonCanStopBeingPriorityAndChangeGroup(t *testing.T) {
	h := newHarness(t)
	id := personNamed(t, h.get("/v1/people"), "Priya Sharma")["id"].(string)

	h.must(http.StatusNoContent, http.MethodPatch, "/v1/people/"+id, map[string]any{"group": "clients"})
	if got := personNamed(t, h.get("/v1/people"), "Priya Sharma")["group"]; got != "clients" {
		t.Errorf("group = %v, want clients", got)
	}
	h.must(http.StatusBadRequest, http.MethodPatch, "/v1/people/"+id, map[string]any{"group": "enemies"})
	h.must(http.StatusBadRequest, http.MethodPatch, "/v1/people/"+id, map[string]any{})
	h.must(http.StatusNotFound, http.MethodPatch, "/v1/people/nobody", map[string]any{"priority": false})

	h.must(http.StatusNoContent, http.MethodPatch, "/v1/people/"+id, map[string]any{"priority": false})
	if n := len(h.get("/v1/people")["priority"].([]any)); n != 1 {
		t.Errorf("priority people = %d, want 1", n)
	}
	// Her call is now an ordinary one: a message, with no nudge rule.
	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919876548832"})
	if rule := start["decision"].(map[string]any)["rule"]; rule == "order:priority" {
		t.Errorf("still treated as priority")
	}
}

func TestBlockingAPersonBlocksEveryNumberAndCanBeUndone(t *testing.T) {
	h := newHarness(t)
	id := personNamed(t, h.get("/v1/people"), "Amma")["id"].(string)
	h.must(http.StatusNoContent, http.MethodPost, "/v1/people/"+id+"/block", nil)

	blocked := h.list("/v1/blocked")
	if len(blocked) != 2 {
		t.Fatalf("blocked = %d numbers, want 2", len(blocked))
	}
	if n := blocked[0]["number"].(string); n != "+91 98••• 0011" && n != "+91 11••• 4455" {
		t.Errorf("number is not masked: %s", n)
	}
	if h.get("/v1/people")["blockedCount"] != float64(2) {
		t.Errorf("blockedCount not 2")
	}
	for _, from := range []string{"+919876500011", "+911122334455"} {
		_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": from})
		if rule := start["decision"].(map[string]any)["rule"]; rule != "order:block" {
			t.Errorf("%s decided by %v, want order:block", from, rule)
		}
	}
	h.must(http.StatusNoContent, http.MethodDelete, "/v1/blocked/"+blocked[0]["id"].(string), nil)
	if len(h.list("/v1/blocked")) != 1 {
		t.Errorf("unblock did not remove the number")
	}
	h.must(http.StatusNotFound, http.MethodDelete, "/v1/blocked/"+blocked[0]["id"].(string), nil)
}

func TestDoNotDisturbHasAnEndAndChangesWhatCallsDo(t *testing.T) {
	h := newHarness(t)
	h.api.PutThrough = true
	courier := map[string]any{"category": "delivery"}

	decide := func() string {
		_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919000000001"})
		_, d := h.do("agent", http.MethodPost, "/internal/calls/"+start["call_id"].(string)+"/decide", courier)
		return d["action"].(string)
	}
	if got := decide(); got != "attempt_put_through" {
		t.Fatalf("a courier outside quiet time = %s, want attempt_put_through", got)
	}

	// No end, an end in the past, or more than 12 hours away: refused.
	h.must(http.StatusBadRequest, http.MethodPut, "/v1/quiet", map[string]any{})
	h.must(http.StatusBadRequest, http.MethodPut, "/v1/quiet", map[string]any{"until": iso(now.Add(-time.Minute))})
	h.must(http.StatusBadRequest, http.MethodPut, "/v1/quiet", map[string]any{"until": iso(now.Add(13 * time.Hour))})

	until := now.Add(2 * time.Hour)
	h.must(http.StatusNoContent, http.MethodPut, "/v1/quiet", map[string]any{"until": iso(until)})
	if quiet, _ := h.get("/v1/home")["quiet"].(map[string]any); quiet == nil || quiet["until"] != iso(until) {
		t.Errorf("home quiet = %v", quiet)
	}
	if got := decide(); got != "take_message" {
		t.Errorf("a courier in quiet time = %s, want take_message", got)
	}

	// It ends by itself when the time passes.
	h.api.Now = func() time.Time { return until.Add(time.Minute) }
	if _, on := h.get("/v1/home")["quiet"]; on {
		t.Errorf("quiet time did not end at its time")
	}
	h.api.Now = func() time.Time { return now }

	h.must(http.StatusNoContent, http.MethodDelete, "/v1/quiet", nil)
	if _, on := h.get("/v1/home")["quiet"]; on {
		t.Errorf("quiet time still on after ending it")
	}
}

func TestPutThroughIsOffUnlessSwitchedOn(t *testing.T) {
	h := newHarness(t)
	id := h.handle("+919000000002", nil, map[string]any{"category": "delivery", "gist": "Parcel at the gate"})
	if out := h.get("/v1/calls/" + id)["outcome"]; out != "message" {
		t.Errorf("outcome = %v, want message", out)
	}
	_, p := h.do("agent", http.MethodPost, "/internal/passthru", map[string]any{"from": "+919000000002"})
	if p["connect"] != false {
		t.Errorf("passthru connect = %v, want false", p["connect"])
	}
}

func TestAPutThroughRingsOnceAndAnUnansweredOneComesBackAsAMessage(t *testing.T) {
	h := newHarness(t)
	h.api.PutThrough = true
	from := "+919000000003"
	finish := map[string]any{"category": "delivery", "gist": "Parcel at the gate"}

	// Nothing is ringing before the call.
	if rec, _ := h.do("app", http.MethodGet, "/v1/incoming", nil); rec.Body.String() != "null\n" {
		t.Fatalf("incoming before any call = %s", rec.Body)
	}
	_, p := h.do("agent", http.MethodPost, "/internal/passthru", map[string]any{"from": from})
	if p["connect"] != false {
		t.Fatalf("passthru with no call = %v", p)
	}

	id := h.handle(from, nil, finish)
	if out := h.get("/v1/calls/" + id)["outcome"]; out != "put_through" {
		t.Fatalf("outcome = %v, want put_through", out)
	}
	// Exotel asks; a different number is not connected on this call's say-so.
	_, p = h.do("agent", http.MethodPost, "/internal/passthru", map[string]any{"from": "09000000003"})
	if p["connect"] != true {
		t.Errorf("passthru = %v, want connect", p)
	}
	_, p = h.do("agent", http.MethodPost, "/internal/passthru", map[string]any{"from": "+919111111111"})
	if p["connect"] != false {
		t.Errorf("another number was connected: %v", p)
	}
	incoming := h.get("/v1/incoming")
	if incoming["id"] != id || incoming["reason"] != "Parcel at the gate" || incoming["name"] != "+91 90••• 0003" {
		t.Errorf("incoming = %v", incoming)
	}

	// The handset does not answer and forwards the call back.
	_, again := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": from})
	if again["bounced"] != true {
		t.Errorf("the returning call was not recognised: %v", again)
	}
	_, d := h.do("agent", http.MethodPost, "/internal/calls/"+again["call_id"].(string)+"/decide", finish)
	if d["action"] != "take_message" {
		t.Errorf("second attempt = %v, want take_message", d["action"])
	}
	if rec, _ := h.do("app", http.MethodGet, "/v1/incoming", nil); rec.Body.String() != "null\n" {
		t.Errorf("still shown as ringing: %s", rec.Body)
	}
	_, p = h.do("agent", http.MethodPost, "/internal/passthru", map[string]any{"from": from})
	if p["connect"] != false {
		t.Errorf("connected a second time: %v", p)
	}
}

func TestTheAppCanAnswerOrDeclineWhatIsRinging(t *testing.T) {
	h := newHarness(t)
	h.api.PutThrough = true
	id := h.handle("+919000000004", nil, map[string]any{"category": "delivery", "gist": "Parcel"})
	h.must(http.StatusBadRequest, http.MethodPost, "/v1/incoming/"+id, map[string]any{"choice": "shout"})
	h.must(http.StatusNoContent, http.MethodPost, "/v1/incoming/"+id, map[string]any{"choice": "answer"})
	if rec, _ := h.do("app", http.MethodGet, "/v1/incoming", nil); rec.Body.String() != "null\n" {
		t.Errorf("still ringing after answering: %s", rec.Body)
	}
}

func TestARecordingIsServedDeletedWithItsCallAndDeletedInBulk(t *testing.T) {
	h := newHarness(t)
	write := func(id string) {
		if err := os.WriteFile(filepath.Join(h.api.RecordingsDir, id+".wav"), []byte("RIFFdata"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	exists := func(id string) bool {
		_, err := os.Stat(filepath.Join(h.api.RecordingsDir, id+".wav"))
		return err == nil
	}
	finish := map[string]any{"category": "work", "gist": "About the review"}
	a, b := h.handle("+919000000005", nil, finish), h.handle("+919000000006", nil, finish)

	// No file yet: the agent cannot claim one, and the app is told there is none.
	if rec, _ := h.do("agent", http.MethodPost, "/internal/calls/"+a+"/recording", nil); rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("recording without a file = %d", rec.Code)
	}
	if _, has := h.get("/v1/calls/" + a)["audio"]; has {
		t.Errorf("audio offered with no recording")
	}
	h.must(http.StatusNotFound, http.MethodGet, "/v1/calls/"+a+"/recording", nil)

	for _, id := range []string{a, b} {
		write(id)
		if rec, _ := h.do("agent", http.MethodPost, "/internal/calls/"+id+"/recording", nil); rec.Code != http.StatusNoContent {
			t.Fatalf("recording = %d %s", rec.Code, rec.Body)
		}
	}
	if got := h.get("/v1/calls/" + a)["audio"]; got != "/v1/calls/"+a+"/recording" {
		t.Errorf("audio = %v", got)
	}
	rec, _ := h.do("app", http.MethodGet, "/v1/calls/"+a+"/recording", nil)
	if rec.Code != http.StatusOK || rec.Body.String() != "RIFFdata" {
		t.Errorf("served %d %q", rec.Code, rec.Body)
	}
	if rec, _ := h.do("", http.MethodGet, "/v1/calls/"+a+"/recording", nil); rec.Code != http.StatusUnauthorized {
		t.Errorf("recording served without the app's secret: %d", rec.Code)
	}

	h.must(http.StatusNoContent, http.MethodDelete, "/v1/calls/"+a, nil)
	if exists(a) {
		t.Errorf("deleting the call left its recording on disk")
	}
	h.must(http.StatusNoContent, http.MethodDelete, "/v1/recordings", nil)
	if exists(b) {
		t.Errorf("delete all recordings left a file")
	}
	if _, has := h.get("/v1/calls/" + b)["audio"]; has {
		t.Errorf("audio still offered after deleting recordings")
	}
	if len(h.list("/v1/calls")) != 1 {
		t.Errorf("deleting recordings must keep the call log")
	}
}

func TestSettingsKeepWhatTheAppChangesAndTheAgentSeesNameAndLanguage(t *testing.T) {
	h := newHarness(t)
	got := h.get("/v1/settings")
	if got["userName"] != "Rohan" || got["language"] != "en" {
		t.Fatalf("settings = %v", got)
	}
	got = h.must(http.StatusOK, http.MethodPatch, "/v1/settings", map[string]any{
		"userName": " Neevesh ", "language": "hi", "audioRetention": 7,
		"rhythm": map[string]any{"preset": "evening", "autoPlay": true},
		"plan":   map[string]any{"pricePerMonth": 0},
	})
	if got["userName"] != "Neevesh" || got["language"] != "hi" || got["audioRetention"] != float64(7) {
		t.Errorf("after patch = %v", got)
	}
	if _, wrote := got["plan"]; wrote {
		t.Errorf("the app was allowed to write the plan")
	}
	// A second, smaller patch leaves the first one in place.
	got = h.must(http.StatusOK, http.MethodPatch, "/v1/settings", map[string]any{"voiceId": "hi-vikram"})
	if got["audioRetention"] != float64(7) || got["voiceId"] != "hi-vikram" {
		t.Errorf("after second patch = %v", got)
	}
	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919000000007"})
	if user := start["user"].(map[string]any); user["name"] != "Neevesh" || user["language"] != "hi" {
		t.Errorf("agent sees %v", user)
	}
	h.must(http.StatusBadRequest, http.MethodPatch, "/v1/settings", map[string]any{"language": "klingon"})
	h.must(http.StatusBadRequest, http.MethodPatch, "/v1/settings", map[string]any{"userName": "  "})
}

func TestSetupIsNotDoneUntilTheAppSaysSo(t *testing.T) {
	h := newHarness(t)
	if h.get("/v1/setup")["done"] != false {
		t.Fatalf("a fresh account is already set up")
	}
	h.must(http.StatusBadRequest, http.MethodPut, "/v1/setup", map[string]any{})
	h.must(http.StatusNoContent, http.MethodPut, "/v1/setup", map[string]any{"done": true})
	if h.get("/v1/setup")["done"] != true {
		t.Errorf("setup not recorded as done")
	}
}

func TestExportHoldsEverythingKept(t *testing.T) {
	h := newHarness(t)
	h.handle("+919876543210", []string{"Hello, who is this?", "Rahul. Tell him the match is at six."},
		map[string]any{"category": "family_friends", "gist": "The match is at six", "message": "The match is at six", "caller_name": "Rahul"})
	out := h.get("/v1/export")
	if out["account"].(map[string]any)["number"] != "+919811122233" {
		t.Errorf("account = %v", out["account"])
	}
	if len(out["people"].([]any)) != 4 || len(out["rules"].([]any)) == 0 {
		t.Errorf("people or rules missing")
	}
	calls := out["calls"].([]any)
	if len(calls) != 1 {
		t.Fatalf("calls = %d", len(calls))
	}
	call := calls[0].(map[string]any)
	if call["name"] != "Rahul Mehta" || len(call["transcript"].([]any)) != 2 || call["message"] == nil {
		t.Errorf("call = %v", call)
	}
}

func TestDeletingTheAccountRemovesEverythingAndStartsAfresh(t *testing.T) {
	h := newHarness(t)
	id := h.handle("+919000000008", []string{"Hello?"}, map[string]any{"category": "work", "gist": "About the review"})
	path := filepath.Join(h.api.RecordingsDir, id+".wav")
	if err := os.WriteFile(path, []byte("RIFF"), 0o600); err != nil {
		t.Fatal(err)
	}
	h.do("agent", http.MethodPost, "/internal/calls/"+id+"/recording", nil)
	h.must(http.StatusOK, http.MethodPatch, "/v1/settings", map[string]any{"userName": "Neevesh"})
	h.must(http.StatusNoContent, http.MethodPut, "/v1/setup", map[string]any{"done": true})
	h.must(http.StatusNoContent, http.MethodPut, "/v1/quiet", map[string]any{"until": iso(now.Add(time.Hour))})

	h.must(http.StatusNoContent, http.MethodDelete, "/v1/account", nil)

	if len(h.list("/v1/calls")) != 0 {
		t.Errorf("calls survived")
	}
	if _, err := os.Stat(path); err == nil {
		t.Errorf("a recording survived")
	}
	if h.get("/v1/settings")["userName"] != "Rohan" || h.get("/v1/setup")["done"] != false {
		t.Errorf("the account was not started afresh")
	}
	if _, on := h.get("/v1/home")["quiet"]; on {
		t.Errorf("quiet time survived")
	}
}

func TestOldRecordingsAndTranscriptsAreDeletedWhenTheirTimeIsUp(t *testing.T) {
	h := newHarness(t)
	finish := map[string]any{"category": "work", "gist": "About the review", "message": "Call me back"}
	id := h.handle("+919000000009", []string{"Hello?", "It is about the review."}, finish)
	path := filepath.Join(h.api.RecordingsDir, id+".wav")
	if err := os.WriteFile(path, []byte("RIFF"), 0o600); err != nil {
		t.Fatal(err)
	}
	h.do("agent", http.MethodPost, "/internal/calls/"+id+"/recording", nil)
	purgeAt := func(days int) {
		t.Helper()
		h.api.Now = func() time.Time { return now.Add(time.Duration(days) * 24 * time.Hour) }
		if err := h.api.Purge(context.Background()); err != nil {
			t.Fatal(err)
		}
	}

	// Defaults: audio for 30 days, transcripts for 90.
	purgeAt(29)
	if _, has := h.get("/v1/calls/" + id)["audio"]; !has {
		t.Fatalf("recording gone before 30 days")
	}
	purgeAt(31)
	call := h.get("/v1/calls/" + id)
	if _, has := call["audio"]; has {
		t.Errorf("recording kept past 30 days")
	}
	if _, err := os.Stat(path); err == nil {
		t.Errorf("recording file kept past 30 days")
	}
	if call["transcript"] == nil || call["message"] == nil {
		t.Errorf("transcript gone before 90 days")
	}
	purgeAt(91)
	call = h.get("/v1/calls/" + id)
	if call["transcript"] != nil || call["message"] != nil {
		t.Errorf("transcript kept past 90 days")
	}
	if call["gist"] != "About the review" {
		t.Errorf("the call log entry must stay: %v", call)
	}
}

func TestKeepingNothingMeansNothingIsWritten(t *testing.T) {
	h := newHarness(t)
	h.must(http.StatusOK, http.MethodPatch, "/v1/settings", map[string]any{"audioRetention": 0, "transcriptRetention": 0})

	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919000000010"})
	if start["record"] != false {
		t.Errorf("the agent was told to record: %v", start["record"])
	}
	id := h.handle("+919000000010", []string{"Hello?", "My card number is a secret."}, map[string]any{"category": "work", "gist": "About the review"})
	path := filepath.Join(h.api.RecordingsDir, id+".wav")
	if err := os.WriteFile(path, []byte("RIFF"), 0o600); err != nil {
		t.Fatal(err)
	}
	if rec, _ := h.do("agent", http.MethodPost, "/internal/calls/"+id+"/recording", nil); rec.Code != http.StatusConflict {
		t.Errorf("a recording was accepted: %d", rec.Code)
	}
	if _, err := os.Stat(path); err == nil {
		t.Errorf("the unwanted recording was left on disk")
	}
	if call := h.get("/v1/calls/" + id); call["transcript"] != nil {
		t.Errorf("a transcript was stored: %v", call["transcript"])
	}
}

func TestByDefaultTheAgentRecords(t *testing.T) {
	h := newHarness(t)
	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919000000011"})
	if start["record"] != true {
		t.Errorf("record = %v, want true", start["record"])
	}
}

func TestTheUsersNumberComesFromTheAppNotFromConfiguration(t *testing.T) {
	h := newHarness(t)
	// A fresh account, seeded the way the server seeds it: with no number.
	h.must(http.StatusNoContent, http.MethodDelete, "/v1/account", nil)
	if err := h.db.SetUserNumber(context.Background(), ""); err != nil {
		t.Fatal(err)
	}
	if h.get("/v1/setup")["hasNumber"] != false {
		t.Fatalf("a fresh account already has a number")
	}
	h.api.PutThrough = true
	from := "+919000000030"
	finish := map[string]any{"category": "delivery", "gist": "Parcel"}

	// With no number there is nobody to ring.
	h.handle(from, nil, finish)
	_, p := h.do("agent", http.MethodPost, "/internal/passthru", map[string]any{"from": from})
	if p["connect"] != false {
		t.Errorf("connected with no number to ring: %v", p)
	}

	// The number cannot be typed in: it is kept only from a call it placed.
	if rec, _ := h.do("app", http.MethodPut, "/v1/account/number", map[string]any{"number": "98765 43210"}); rec.Code == http.StatusNoContent {
		t.Fatalf("an unverified number was accepted")
	}
	h.must(http.StatusOK, http.MethodPost, "/v1/verify", nil)
	h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "09876543210"})
	h.must(http.StatusNoContent, http.MethodPost, "/v1/verify/confirm", nil)
	if h.get("/v1/setup")["hasNumber"] != true {
		t.Errorf("the number was not kept")
	}
	if n := h.get("/v1/export")["account"].(map[string]any)["number"]; n != "+919876543210" {
		t.Errorf("stored as %v", n)
	}

	// Exotel is told the number only for the call being put through.
	other := "+919000000031"
	h.handle(other, nil, finish)
	_, d := h.do("agent", http.MethodPost, "/internal/dial", map[string]any{"from": other})
	if d["to"] != "+919876543210" {
		t.Errorf("dial = %v", d)
	}
	_, d = h.do("agent", http.MethodPost, "/internal/dial", map[string]any{"from": "+919111111111"})
	if d["to"] != "" {
		t.Errorf("the number was given out for a call that is not ringing: %v", d)
	}
	if rec, _ := h.do("app", http.MethodPost, "/internal/dial", map[string]any{"from": other}); rec.Code != http.StatusUnauthorized {
		t.Errorf("dial without the agent's secret = %d", rec.Code)
	}
}

func TestVerifyByCall(t *testing.T) {
	h := newHarness(t)
	const mine = "+919000011111"
	start := func(from string) map[string]any {
		t.Helper()
		rec, body := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": from})
		if rec.Code != http.StatusOK {
			t.Fatalf("start = %d %s", rec.Code, rec.Body)
		}
		return body
	}
	state := func() (string, string) {
		t.Helper()
		_, body := h.do("app", http.MethodGet, "/v1/verify", nil)
		return body["state"].(string), body["number"].(string)
	}

	// With no verification waiting, a call is an ordinary call.
	if s, _ := state(); s != "idle" {
		t.Fatalf("state = %q, want idle", s)
	}
	if body := start(mine); body["verify"] != nil || body["call_id"] == nil {
		t.Fatalf("ordinary call treated as verification: %v", body)
	}
	if rec, _ := h.do("app", http.MethodPost, "/v1/verify/confirm", nil); rec.Code != http.StatusConflict {
		t.Fatalf("confirm with nothing heard = %d", rec.Code)
	}

	rec, body := h.do("app", http.MethodPost, "/v1/verify", nil)
	if rec.Code != http.StatusOK || body["dial"] != "+912048565367" {
		t.Fatalf("start verify = %d %v", rec.Code, body)
	}
	if s, _ := state(); s != "waiting" {
		t.Fatalf("state = %q, want waiting", s)
	}

	// A withheld number proves nothing.
	if body := start(""); body["verify"] != true || body["heard"] != false {
		t.Fatalf("withheld call = %v", body)
	}
	if s, _ := state(); s != "hidden" {
		t.Fatalf("state = %q, want hidden", s)
	}

	// The call is claimed, keeps no call record, and waits to be confirmed.
	before := len(h.list("/v1/calls"))
	if body := start(mine); body["verify"] != true || body["heard"] != true || body["call_id"] != nil {
		t.Fatalf("verification call = %v", body)
	}
	if after := len(h.list("/v1/calls")); after != before {
		t.Fatalf("verification call was kept: %d calls, was %d", after, before)
	}
	if s, n := state(); s != "heard" || n != mine {
		t.Fatalf("state = %q %q", s, n)
	}
	// A second caller in the window is an ordinary call and changes nothing.
	if body := start("+919000022222"); body["verify"] != nil {
		t.Fatalf("second call claimed: %v", body)
	}
	user, _ := h.db.User(context.Background())
	if user.MSISDN == mine {
		t.Fatal("number saved before the user confirmed it")
	}

	if rec, _ := h.do("app", http.MethodPost, "/v1/verify/confirm", nil); rec.Code != http.StatusNoContent {
		t.Fatalf("confirm = %d %s", rec.Code, rec.Body)
	}
	if user, _ = h.db.User(context.Background()); user.MSISDN != mine {
		t.Fatalf("number = %q", user.MSISDN)
	}
	if s, _ := state(); s != "idle" {
		t.Fatalf("state after confirm = %q", s)
	}

	// The window closes by itself.
	h.do("app", http.MethodPost, "/v1/verify", nil)
	h.api.Now = func() time.Time { return now.Add(verifyWindow + time.Second) }
	if s, _ := state(); s != "expired" {
		t.Fatalf("state = %q, want expired", s)
	}
	if body := start(mine); body["verify"] != nil {
		t.Fatalf("call after the window claimed: %v", body)
	}
}
