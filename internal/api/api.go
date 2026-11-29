// Package api is the HTTP surface of the backend.
//
// Two audiences, two secrets:
//   - /v1/*       the phone app, with "Authorization: Bearer <APP_API_TOKEN>"
//   - /internal/* the voice agent, with "X-Agent-Token: <AGENT_API_TOKEN>"
//
// The voice agent runs the conversation but decides nothing: it asks
// /internal/.../decide what to do, and the rules engine answers (I1).
package api

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/ai"
	"github.com/neeveshjain/CallSaathi/internal/httpx"
	"github.com/neeveshjain/CallSaathi/internal/store"
)

// API serves the app and the agent from one store.
type API struct {
	Store      *store.Store
	Log        *slog.Logger
	AppToken   string
	AgentToken string
	// Now is the clock; tests replace it.
	Now func() time.Time
	// RecordingsDir is where the agent leaves each call's audio.
	RecordingsDir string
	// PutThrough allows a call to be handed to the user's handset.
	PutThrough bool
	// Reseed recreates the demo user after the account is deleted.
	Reseed func(ctx context.Context) error

	// The AI services. Each may be nil: its routes then answer 503, and
	// without a Guard the voice model's own scam flag is all there is.
	Transcriber ai.Transcriber
	Speaker     ai.Speaker
	Interpreter ai.Interpreter
	Guard       ai.Guard
	// Verifier texts the code that proves the user's number. Nil means no
	// SMS service is set up: the app then accepts a simulated code.
	Verifier Verifier

	voice  voiceState
	guard  guardState
	speech speechCache
	otp    otpState
}

// Mount adds every route to the mux.
func (a *API) Mount(mux *http.ServeMux) {
	app := a.requireApp
	mux.HandleFunc("GET /v1/home", app(a.home))
	mux.HandleFunc("GET /v1/calls", app(a.calls))
	mux.HandleFunc("GET /v1/calls/{id}", app(a.call))
	mux.HandleFunc("DELETE /v1/calls/{id}", app(a.deleteCall))
	mux.HandleFunc("POST /v1/calls/{id}/correction", app(a.correct))
	mux.HandleFunc("POST /v1/calls/{id}/block", app(a.blockCaller))
	mux.HandleFunc("POST /v1/calls/{id}/genuine", app(a.markGenuine))
	mux.HandleFunc("POST /v1/calls/{id}/unblock", app(a.unblockCaller))
	mux.HandleFunc("GET /v1/rules", app(a.rules))
	mux.HandleFunc("PATCH /v1/rules/{id}", app(a.patchRule))
	mux.HandleFunc("DELETE /v1/rules/{id}", app(a.deleteRule))
	mux.HandleFunc("GET /v1/forwarding/check", app(a.forwardingCheck))
	mux.HandleFunc("GET /v1/calls/{id}/recording", app(a.recording))
	mux.HandleFunc("GET /v1/people", app(a.people))
	mux.HandleFunc("PATCH /v1/people/{id}", app(a.patchPerson))
	mux.HandleFunc("POST /v1/people/{id}/block", app(a.blockPerson))
	mux.HandleFunc("GET /v1/blocked", app(a.blocked))
	mux.HandleFunc("DELETE /v1/blocked/{id}", app(a.unblockNumber))
	mux.HandleFunc("PUT /v1/quiet", app(a.startQuiet))
	mux.HandleFunc("DELETE /v1/quiet", app(a.endQuiet))
	mux.HandleFunc("GET /v1/incoming", app(a.incoming))
	mux.HandleFunc("POST /v1/incoming/{id}", app(a.answerIncoming))
	mux.HandleFunc("GET /v1/settings", app(a.settings))
	mux.HandleFunc("PATCH /v1/settings", app(a.patchSettings))
	mux.HandleFunc("GET /v1/setup", app(a.setup))
	mux.HandleFunc("PUT /v1/setup", app(a.putSetup))
	mux.HandleFunc("PUT /v1/account/number", app(a.putNumber))
	mux.HandleFunc("POST /v1/verify/send", app(a.sendCode))
	mux.HandleFunc("POST /v1/verify/check", app(a.checkCode))
	mux.HandleFunc("GET /v1/export", app(a.export))
	mux.HandleFunc("DELETE /v1/recordings", app(a.deleteRecordings))
	mux.HandleFunc("DELETE /v1/account", app(a.deleteAccount))
	mux.HandleFunc("POST /v1/voice/transcribe", app(a.transcribe))
	mux.HandleFunc("POST /v1/voice/interpret", app(a.interpret))
	mux.HandleFunc("POST /v1/voice/choose", app(a.choose))
	mux.HandleFunc("POST /v1/voice/confirm", app(a.confirm))
	mux.HandleFunc("POST /v1/voice/speak", app(a.speak))
	mux.HandleFunc("GET /v1/voice/speak", app(a.speak))
	mux.HandleFunc("GET /v1/digest/audio", app(a.digestAudio))
	mux.HandleFunc("GET /v1/knowledge", app(a.knowledge))
	mux.HandleFunc("DELETE /v1/facts/{id}", app(a.deleteFact))
	mux.HandleFunc("GET /v1/reminders", app(a.reminders))
	mux.HandleFunc("PATCH /v1/reminders/{id}", app(a.patchReminder))

	agent := a.requireAgent
	mux.HandleFunc("POST /internal/calls", agent(a.startCall))
	mux.HandleFunc("POST /internal/calls/{id}/turns", agent(a.addTurn))
	mux.HandleFunc("POST /internal/calls/{id}/decide", agent(a.decide))
	mux.HandleFunc("POST /internal/calls/{id}/finish", agent(a.finishCall))
	mux.HandleFunc("POST /internal/calls/{id}/recording", agent(a.setRecording))
	mux.HandleFunc("POST /internal/passthru", agent(a.passthru))
	mux.HandleFunc("POST /internal/dial", agent(a.dial))
}

func (a *API) now() time.Time {
	if a.Now != nil {
		return a.Now()
	}
	return time.Now()
}

func same(got, want string) bool {
	return want != "" && subtle.ConstantTimeCompare([]byte(got), []byte(want)) == 1
}

func (a *API) requireApp(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		if !same(token, a.AppToken) {
			httpx.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		next(w, r)
	}
}

func (a *API) requireAgent(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !same(r.Header.Get("X-Agent-Token"), a.AgentToken) {
			httpx.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		next(w, r)
	}
}

// fail maps a store error to a response. The cause is logged by code
// only: errors here can quote stored content.
func (a *API) fail(w http.ResponseWriter, r *http.Request, err error) {
	if errors.Is(err, store.ErrNotFound) {
		httpx.Error(w, http.StatusNotFound, "not_found")
		return
	}
	if a.Log != nil {
		a.Log.Error("request failed", "route", r.Pattern)
	}
	httpx.Error(w, http.StatusInternalServerError, "internal")
}

func decode(w http.ResponseWriter, r *http.Request, into any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(into); err != nil {
		httpx.Error(w, http.StatusBadRequest, "bad_request")
		return false
	}
	return true
}

func iso(t time.Time) string { return t.UTC().Format(time.RFC3339) }

func isoPtr(t *time.Time) *string {
	if t == nil {
		return nil
	}
	s := iso(*t)
	return &s
}
