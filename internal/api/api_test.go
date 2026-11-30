package api

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/policy"
	"github.com/neeveshjain/CallSaathi/internal/store"
)

var now = time.Date(2026, 11, 29, 11, 0, 0, 0, time.UTC)

type harness struct {
	t   *testing.T
	mux *http.ServeMux
	db  *store.Store
	api *API
}

func newHarness(t *testing.T) *harness {
	t.Helper()
	ctx := context.Background()
	db, err := store.Open(ctx, ":memory:", "pepper")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	seed, err := store.ReadSeed(filepath.Join("..", "..", "seed", "demo.json"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.SeedIfEmpty(ctx, seed, "+919811122233", "+912048565367", now.Add(-48*time.Hour)); err != nil {
		t.Fatal(err)
	}
	a := &API{
		Store: db, AppToken: "app-secret", AgentToken: "agent-secret", Now: func() time.Time { return now },
		RecordingsDir: t.TempDir(),
		Reseed: func(ctx context.Context) error {
			_, err := db.SeedIfEmpty(ctx, seed, "+919811122233", "+912048565367", now)
			return err
		},
	}
	mux := http.NewServeMux()
	a.Mount(mux)
	return &harness{t, mux, db, a}
}

// do sends a request as the app ("app"), the agent ("agent") or nobody ("").
func (h *harness) do(as, method, path string, body any) (*httptest.ResponseRecorder, map[string]any) {
	h.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			h.t.Fatal(err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	switch as {
	case "app":
		req.Header.Set("Authorization", "Bearer app-secret")
	case "agent":
		req.Header.Set("X-Agent-Token", "agent-secret")
	}
	rec := httptest.NewRecorder()
	h.mux.ServeHTTP(rec, req)
	var out map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return rec, out
}

func (h *harness) list(path string) []map[string]any {
	h.t.Helper()
	rec, _ := h.do("app", http.MethodGet, path, nil)
	if rec.Code != http.StatusOK {
		h.t.Fatalf("GET %s = %d %s", path, rec.Code, rec.Body)
	}
	var out []map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		h.t.Fatal(err)
	}
	return out
}

// handle runs one whole call the way the agent does and returns its id.
func (h *harness) handle(from string, turns []string, finish map[string]any) string {
	h.t.Helper()
	rec, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": from})
	if rec.Code != http.StatusOK {
		h.t.Fatalf("start = %d %s", rec.Code, rec.Body)
	}
	id := start["call_id"].(string)
	for i, text := range turns {
		speaker := "agent"
		if i%2 == 1 {
			speaker = "caller"
		}
		if rec, _ := h.do("agent", http.MethodPost, "/internal/calls/"+id+"/turns", map[string]any{"speaker": speaker, "text": text}); rec.Code != http.StatusNoContent {
			h.t.Fatalf("turn = %d %s", rec.Code, rec.Body)
		}
	}
	if rec, _ := h.do("agent", http.MethodPost, "/internal/calls/"+id+"/finish", finish); rec.Code != http.StatusOK {
		h.t.Fatalf("finish = %d %s", rec.Code, rec.Body)
	}
	return id
}

func TestEachAudienceNeedsItsOwnSecret(t *testing.T) {
	h := newHarness(t)
	cases := []struct {
		as, method, path string
		want             int
	}{
		{"", http.MethodGet, "/v1/calls", http.StatusUnauthorized},
		{"agent", http.MethodGet, "/v1/calls", http.StatusUnauthorized},
		{"app", http.MethodGet, "/v1/calls", http.StatusOK},
		{"", http.MethodPost, "/internal/calls", http.StatusUnauthorized},
		{"app", http.MethodPost, "/internal/calls", http.StatusUnauthorized},
	}
	for _, c := range cases {
		if rec, _ := h.do(c.as, c.method, c.path, map[string]any{}); rec.Code != c.want {
			t.Errorf("%s %s as %q = %d, want %d", c.method, c.path, c.as, rec.Code, c.want)
		}
	}
	// An empty configured token must never match an empty header.
	open := &API{Store: h.db}
	mux := http.NewServeMux()
	open.Mount(mux)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/v1/calls", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Errorf("no token configured: got %d, want 401", rec.Code)
	}
}

func TestStartCallSaysWhoIsCallingAndWhatTheRulesSay(t *testing.T) {
	h := newHarness(t)

	// Exotel sends numbers in national form; a saved friend is recognised.
	_, out := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "09876543210"})
	caller := out["caller"].(map[string]any)
	if caller["known"] != true || caller["name"] != "Rahul Mehta" || caller["priority"] != false {
		t.Errorf("unexpected caller: %+v", caller)
	}
	if out["user"].(map[string]any)["name"] != "Rohan" {
		t.Errorf("unexpected user: %+v", out["user"])
	}

	// A missed priority contact: message, and tell the user now.
	_, out = h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "+919876500011"})
	if d := out["decision"].(map[string]any); d["action"] != string(policy.TakeMessageAndNudge) {
		t.Errorf("priority contact: got %+v", d)
	}

	// A blocked number is declined before a word is spoken.
	if _, err := h.db.AddBlock(context.Background(), "+919700011122", "scam", now.Add(-time.Hour), nil); err != nil {
		t.Fatal(err)
	}
	_, out = h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "9700011122"})
	if d := out["decision"].(map[string]any); d["action"] != string(policy.Decline) || d["rule"] != "order:block" {
		t.Errorf("blocked number: got %+v", d)
	}

	// A withheld number is an unknown caller, not an error.
	rec, out := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": ""})
	if rec.Code != http.StatusOK || out["caller"].(map[string]any)["known"] != false {
		t.Errorf("withheld number: %d %+v", rec.Code, out)
	}
}

func TestTheRulesEngineDecidesNotTheAgent(t *testing.T) {
	h := newHarness(t)
	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "9812344471"})
	id := start["call_id"].(string)
	decide := func(body map[string]any) map[string]any {
		_, out := h.do("agent", http.MethodPost, "/internal/calls/"+id+"/decide", body)
		return out
	}

	if d := decide(map[string]any{"category": "sales"}); d["action"] != "decline" || d["outcome"] != "declined" {
		t.Errorf("sales should be declined by the seeded rule: %+v", d)
	}
	if d := decide(map[string]any{"category": "family_friends"}); d["action"] != "take_message" {
		t.Errorf("a friend should leave a message: %+v", d)
	}
	if d := decide(map[string]any{"category": "sales", "scam": "likely"}); d["action"] != "end_as_scam" {
		t.Errorf("a likely scam should be ended: %+v", d)
	}
	if d := decide(map[string]any{"category": "delivery", "scam": "suspicious"}); d["action"] != "withhold" {
		t.Errorf("a suspicious call should be withheld: %+v", d)
	}
	// Put-through is not built yet: a call the rules would connect
	// becomes a message, never a promise to connect.
	if d := decide(map[string]any{"category": "delivery"}); d["action"] != "take_message" || d["outcome"] != "message" {
		t.Errorf("delivery should fall back to a message for now: %+v", d)
	}
	if d := decide(map[string]any{"category": "made_up"}); d["rule"] != "default:unknown" {
		t.Errorf("an unknown category should be treated as unknown: %+v", d)
	}
}

func TestAHandledCallReachesTheApp(t *testing.T) {
	h := newHarness(t)
	id := h.handle("09876543210",
		[]string{"Hello, I am Rohan's AI assistant on a recorded line.", "This is Rahul, shall we meet at 7?"},
		map[string]any{
			"category": "family_friends", "gist": "Wants to meet at 7 pm", "caller_name": "Rahul",
			"message": "Wants to meet at 7 pm", "duration_sec": 31, "language": "en",
		})

	calls := h.list("/v1/calls")
	if len(calls) != 1 {
		t.Fatalf("want 1 call, got %d", len(calls))
	}
	c := calls[0]
	if c["callerName"] != "Rahul Mehta" || c["callerNumber"] != "+919876543210" || c["outcome"] != "message" ||
		c["gist"] != "Wants to meet at 7 pm" || c["durationSec"] != float64(31) {
		t.Errorf("unexpected call summary: %+v", c)
	}
	if _, has := c["scamTier"]; has {
		t.Errorf("an ordinary call must not carry a scam tier: %+v", c)
	}

	_, d := h.do("app", http.MethodGet, "/v1/calls/"+id, nil)
	if d["callerLabel"] != "Rahul" || d["userLanguage"] != "English" {
		t.Errorf("unexpected labels: %+v", d)
	}
	transcript := d["transcript"].([]any)
	if len(transcript) != 2 || transcript[1].(map[string]any)["speaker"] != "caller" {
		t.Errorf("unexpected transcript: %+v", transcript)
	}
	msg := d["message"].(map[string]any)
	if msg["who"] != "Rahul" || msg["body"] != "Wants to meet at 7 pm" || msg["callbackSameNumber"] != true {
		t.Errorf("unexpected message: %+v", msg)
	}

	_, home := h.do("app", http.MethodGet, "/v1/home", nil)
	digests := home["digests"].([]any)
	if len(digests) != 1 {
		t.Fatalf("want one digest, got %+v", home)
	}
	lines := digests[0].(map[string]any)["lines"].([]any)
	if lines[0] != "One call." || lines[1] != "Rahul: Wants to meet at 7 pm." {
		t.Errorf("unexpected digest: %+v", lines)
	}
	if names := home["priorityNames"].([]any); len(names) != 2 || names[0] != "Amma" {
		t.Errorf("unexpected priority names: %+v", names)
	}
}

func TestHomeHasNoDigestWhenNothingHappened(t *testing.T) {
	h := newHarness(t)
	_, home := h.do("app", http.MethodGet, "/v1/home", nil)
	if digests := home["digests"].([]any); len(digests) != 0 {
		t.Errorf("an empty digest must never be sent: %+v", digests)
	}
	if home["status"].(map[string]any)["kind"] != "answering" {
		t.Errorf("unexpected status: %+v", home["status"])
	}
	// Real data is not marked as a demo; invented data is.
	if home["demo"] != nil {
		t.Errorf("real data marked as demo")
	}
	h.api.Demo = true
	if _, demo := h.do("app", http.MethodGet, "/v1/home", nil); demo["demo"] != true {
		t.Errorf("demo data not marked: %v", demo["demo"])
	}
	// With no AI services attached, Home names the keys that are not set.
	keys, _ := home["keysNotSet"].([]any)
	if len(keys) != 2 || keys[0] != "OPENAI_API_KEY" || keys[1] != "DEEPGRAM_API_KEY" {
		t.Errorf("keysNotSet = %v", home["keysNotSet"])
	}
}

func TestAScamCallIsBlockedAndShownWithItsClaim(t *testing.T) {
	h := newHarness(t)
	id := h.handle("9700011122", nil, map[string]any{
		"category": "institution", "scam": "likely", "gist": "Claimed to be police, asked for money",
		"claimed": "To be a police officer", "asked_for": "A money transfer", "message": "Transfer money now",
	})
	_, d := h.do("app", http.MethodGet, "/v1/calls/"+id, nil)
	if d["outcome"] != "scam" || d["scamTier"] != "likely" {
		t.Errorf("want a scam outcome: %+v", d)
	}
	scam := d["scam"].(map[string]any)
	if scam["claimed"] != "To be a police officer" || scam["askedFor"] != "A money transfer" || scam["blockedUntil"] == nil {
		t.Errorf("unexpected scam detail: %+v", scam)
	}
	if _, has := d["message"]; has {
		t.Errorf("a scammer's words are not stored as a message: %+v", d["message"])
	}
	// The next call from that number is declined at once.
	_, next := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "9700011122"})
	if next["decision"].(map[string]any)["outcome"] != "declined" {
		t.Errorf("a repeat call should be declined: %+v", next["decision"])
	}
	// "This was real" lifts the block from the next call (SCM-9).
	rec, receipt := h.do("app", http.MethodPost, "/v1/calls/"+id+"/genuine", nil)
	if rec.Code != http.StatusOK || !strings.HasPrefix(receipt["sentence"].(string), "I’ll allow +91 97••• 1122") {
		t.Errorf("genuine: %d %+v", rec.Code, receipt)
	}
	_, after := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "9700011122"})
	if after["decision"].(map[string]any)["outcome"] == "declined" {
		t.Errorf("the number should be allowed again: %+v", after["decision"])
	}
}

func TestSecretsAreNeverStored(t *testing.T) {
	h := newHarness(t)
	id := h.handle("9812300011", nil, map[string]any{
		"category": "family_friends", "gist": "The OTP is 482913", "message": "Tell him the OTP is 482913",
	})
	rec, d := h.do("app", http.MethodGet, "/v1/calls/"+id, nil)
	if strings.Contains(rec.Body.String(), "482913") {
		t.Fatalf("an OTP was stored: %s", rec.Body)
	}
	if _, has := d["message"]; has {
		t.Errorf("the message should have been refused: %+v", d)
	}
}

func TestACorrectionBecomesARuleAndChangesTheNextCall(t *testing.T) {
	h := newHarness(t)
	id := h.handle("9812344471", nil, map[string]any{"category": "sales", "gist": "Pre-approved personal loan"})
	if c := h.list("/v1/calls")[0]; c["outcome"] != "declined" || c["category"] != "sales" {
		t.Fatalf("setup: want a declined sales call, got %+v", c)
	}

	rec, receipt := h.do("app", http.MethodPost, "/v1/calls/"+id+"/correction", map[string]any{"outcome": "message"})
	if rec.Code != http.StatusOK || receipt["sentence"] != "I’ll take a message from +91 98••• 4471 from now on" {
		t.Fatalf("correction: %d %+v", rec.Code, receipt)
	}
	ruleID := receipt["ruleId"].(string)

	rules := h.list("/v1/rules")
	if len(rules) != 2 || rules[0]["id"] != ruleID || rules[0]["source"] != "correction" || rules[0]["section"] != "who" || rules[0]["state"] != "active" {
		t.Errorf("unexpected rules: %+v", rules)
	}
	if rules[1]["sentence"] != "No loan or credit card calls" || rules[1]["section"] != "decline" {
		t.Errorf("unexpected seeded rule: %+v", rules[1])
	}

	_, start := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "9812344471"})
	next := start["call_id"].(string)
	_, d := h.do("agent", http.MethodPost, "/internal/calls/"+next+"/decide", map[string]any{"category": "sales"})
	if d["action"] != "take_message" || d["rule"] != ruleID {
		t.Errorf("the correction should now decide: %+v", d)
	}

	// Switching the rule off pauses it; deleting it is the undo.
	if rec, _ := h.do("app", http.MethodPatch, "/v1/rules/"+ruleID, map[string]any{"active": false}); rec.Code != http.StatusNoContent {
		t.Fatalf("pause = %d", rec.Code)
	}
	if rules := h.list("/v1/rules"); rules[0]["state"] != "paused" {
		t.Errorf("want paused, got %+v", rules[0])
	}
	if rec, _ := h.do("app", http.MethodDelete, "/v1/rules/"+ruleID, nil); rec.Code != http.StatusNoContent {
		t.Fatalf("delete = %d", rec.Code)
	}
	if rules := h.list("/v1/rules"); len(rules) != 1 {
		t.Errorf("want the correction gone, got %+v", rules)
	}
	if rec, _ := h.do("app", http.MethodDelete, "/v1/rules/"+ruleID, nil); rec.Code != http.StatusNotFound {
		t.Errorf("deleting twice = %d, want 404", rec.Code)
	}
}

func TestBlockAndItsUndo(t *testing.T) {
	h := newHarness(t)
	id := h.handle("9812344471", nil, map[string]any{"category": "sales"})
	_, receipt := h.do("app", http.MethodPost, "/v1/calls/"+id+"/block", nil)
	blockID := receipt["ruleId"].(string)
	if !strings.HasPrefix(blockID, "block:") {
		t.Fatalf("unexpected receipt: %+v", receipt)
	}
	if blocks, _ := h.db.Blocks(context.Background(), now); len(blocks) != 1 {
		t.Fatalf("want one block, got %+v", blocks)
	}
	if rec, _ := h.do("app", http.MethodDelete, "/v1/rules/"+blockID, nil); rec.Code != http.StatusNoContent {
		t.Fatalf("undo = %d", rec.Code)
	}
	if blocks, _ := h.db.Blocks(context.Background(), now); len(blocks) != 0 {
		t.Errorf("want the block undone, got %+v", blocks)
	}
}

func TestACallWithNoNumberCannotBeGivenARule(t *testing.T) {
	h := newHarness(t)
	id := h.handle("", nil, map[string]any{"category": "family_friends"})
	if rec, _ := h.do("app", http.MethodPost, "/v1/calls/"+id+"/correction", map[string]any{"outcome": "declined"}); rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("got %d, want 422", rec.Code)
	}
}

func TestBadRequests(t *testing.T) {
	h := newHarness(t)
	id := h.handle("9812344471", nil, map[string]any{"category": "sales"})
	cases := []struct {
		as, method, path string
		body             any
		want             int
	}{
		{"app", http.MethodGet, "/v1/calls/nope", nil, http.StatusNotFound},
		{"app", http.MethodDelete, "/v1/calls/nope", nil, http.StatusNotFound},
		{"app", http.MethodPost, "/v1/calls/" + id + "/correction", map[string]any{"outcome": "explode"}, http.StatusBadRequest},
		{"app", http.MethodPatch, "/v1/rules/x", map[string]any{}, http.StatusBadRequest},
		{"agent", http.MethodPost, "/internal/calls/" + id + "/turns", map[string]any{"speaker": "narrator", "text": "x"}, http.StatusBadRequest},
		{"agent", http.MethodPost, "/internal/calls/nope/decide", map[string]any{}, http.StatusNotFound},
	}
	for _, c := range cases {
		if rec, _ := h.do(c.as, c.method, c.path, c.body); rec.Code != c.want {
			t.Errorf("%s %s = %d, want %d (%s)", c.method, c.path, rec.Code, c.want, rec.Body)
		}
	}
	if rec, _ := h.do("app", http.MethodDelete, "/v1/calls/"+id, nil); rec.Code != http.StatusNoContent {
		t.Errorf("delete call = %d", rec.Code)
	}
}

func TestDigestOrder(t *testing.T) {
	calls := []store.Call{
		{Outcome: policy.Declined},
		{Outcome: policy.Message, ContactName: "Rahul Mehta", Gist: "Wants to meet at 7 pm"},
		{Outcome: policy.Scam, ScamClaimed: "To be a police officer"},
		{Outcome: policy.Declined},
		{Outcome: policy.Message, Gist: "Delivery tomorrow"},
	}
	got := strings.Join(Digest(calls), " | ")
	want := "5 calls. | A caller claiming to be a police officer was stopped. | Rahul: Wants to meet at 7 pm. | Delivery tomorrow. | 2 calls declined."
	if got != want {
		t.Errorf("\n got %s\nwant %s", got, want)
	}
	if Digest(nil) != nil {
		t.Error("no calls must give no digest")
	}
}

func TestForwardingCheckTurnsTrueWhenACallArrives(t *testing.T) {
	h := newHarness(t)
	check := func(since time.Time) (int, any) {
		rec, out := h.do("app", http.MethodGet, "/v1/forwarding/check?since="+since.UTC().Format(time.RFC3339), nil)
		return rec.Code, out["reached"]
	}
	if code, reached := check(now.Add(-time.Minute)); code != http.StatusOK || reached != false {
		t.Errorf("no calls yet: %d %v", code, reached)
	}
	// A call that has only just started counts: the caller may still be on the line.
	if rec, _ := h.do("agent", http.MethodPost, "/internal/calls", map[string]any{"from": "9812344471"}); rec.Code != http.StatusOK {
		t.Fatal(rec.Body)
	}
	if _, reached := check(now.Add(-time.Minute)); reached != true {
		t.Error("a call arrived after the test began, so forwarding works")
	}
	if _, reached := check(now.Add(time.Minute)); reached != false {
		t.Error("a call from before the test began proves nothing")
	}
	if rec, _ := h.do("app", http.MethodGet, "/v1/forwarding/check?since=yesterday", nil); rec.Code != http.StatusBadRequest {
		t.Errorf("bad since = %d", rec.Code)
	}
}
