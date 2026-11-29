package api

import (
	"net/http"
	"sync"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/httpx"
)

// verifyWindow is how long the server waits for the user's call after the
// app asks to verify, and how long a number it heard waits to be confirmed.
const verifyWindow = 5 * time.Minute

// verifyState is the one verification in progress. The user proves the
// number is theirs by calling the CallSaathi number from it: the number
// then comes from the phone network, not from anything typed. It is held
// in memory only, and never logged.
type verifyState struct {
	mu     sync.Mutex
	until  time.Time
	heard  string
	hidden bool
}

// take claims an arriving call as the verification call. It reports false
// when no verification is waiting, and the call is then an ordinary one.
func (v *verifyState) take(from string, now time.Time) bool {
	v.mu.Lock()
	defer v.mu.Unlock()
	if !now.Before(v.until) || v.heard != "" {
		return false
	}
	// A withheld number proves nothing; the app asks the user to call again.
	v.heard, v.hidden = from, from == ""
	if from != "" {
		v.until = now.Add(verifyWindow)
	}
	return true
}

func (v *verifyState) status(now time.Time) (state, number string) {
	v.mu.Lock()
	defer v.mu.Unlock()
	switch {
	case v.until.IsZero():
		return "idle", ""
	case !now.Before(v.until):
		return "expired", ""
	case v.heard != "":
		return "heard", v.heard
	case v.hidden:
		return "hidden", ""
	}
	return "waiting", ""
}

// startVerify opens the window and tells the app which number to call.
func (a *API) startVerify(w http.ResponseWriter, r *http.Request) {
	user, err := a.Store.User(r.Context())
	if err != nil {
		a.fail(w, r, err)
		return
	}
	if user.DID == "" {
		httpx.Error(w, http.StatusServiceUnavailable, "no_agent_number")
		return
	}
	a.verify.mu.Lock()
	a.verify.until, a.verify.heard, a.verify.hidden = a.now().Add(verifyWindow), "", false
	a.verify.mu.Unlock()
	httpx.JSON(w, http.StatusOK, map[string]any{
		"dial": user.DID, "seconds": int(verifyWindow.Seconds()),
	})
}

func (a *API) verifyStatus(w http.ResponseWriter, _ *http.Request) {
	state, number := a.verify.status(a.now())
	httpx.JSON(w, http.StatusOK, map[string]string{"state": state, "number": number})
}

// confirmVerify records the number the call came from as the user's own,
// once the user has said in the app that it is theirs.
func (a *API) confirmVerify(w http.ResponseWriter, r *http.Request) {
	state, number := a.verify.status(a.now())
	if state != "heard" {
		httpx.Error(w, http.StatusConflict, "nothing_to_confirm")
		return
	}
	if err := a.Store.SetUserNumber(r.Context(), number); err != nil {
		a.fail(w, r, err)
		return
	}
	a.verify.mu.Lock()
	a.verify.until, a.verify.heard, a.verify.hidden = time.Time{}, "", false
	a.verify.mu.Unlock()
	w.WriteHeader(http.StatusNoContent)
}
