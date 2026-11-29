package api

import (
	"context"
	"errors"
	"net/http"
	"regexp"
	"sync"

	"github.com/neeveshjain/CallSaathi/internal/httpx"
	"github.com/neeveshjain/CallSaathi/internal/otp"
	"github.com/neeveshjain/CallSaathi/internal/phone"
)

// Verifier sends a one-time code to a number and checks what was typed.
type Verifier interface {
	Send(ctx context.Context, number string) error
	Check(ctx context.Context, number, code string) (otp.Result, error)
}

// otpState is the number a code was last sent to. It is held in memory
// only: a restart means asking for a new code.
type otpState struct {
	mu     sync.Mutex
	number string
}

var sixDigits = regexp.MustCompile(`^\d{4,10}$`)

// sendCode texts a code to the number typed in setup.
func (a *API) sendCode(w http.ResponseWriter, r *http.Request) {
	if a.Verifier == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "not_configured")
		return
	}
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
	switch err := a.Verifier.Send(r.Context(), number); {
	case errors.Is(err, otp.ErrRefused):
		httpx.Error(w, http.StatusUnprocessableEntity, "refused")
		return
	case errors.Is(err, otp.ErrTooMany):
		httpx.Error(w, http.StatusTooManyRequests, "too_many")
		return
	case err != nil:
		if a.Log != nil {
			a.Log.Error("code not sent")
		}
		httpx.Error(w, http.StatusBadGateway, "send_failed")
		return
	}
	a.otp.mu.Lock()
	a.otp.number = number
	a.otp.mu.Unlock()
	w.WriteHeader(http.StatusNoContent)
}

// checkCode checks the typed code and, when it is right, records the
// number as the user's own.
func (a *API) checkCode(w http.ResponseWriter, r *http.Request) {
	if a.Verifier == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "not_configured")
		return
	}
	var body struct {
		Code string `json:"code"`
	}
	if !decode(w, r, &body) {
		return
	}
	if !sixDigits.MatchString(body.Code) {
		httpx.Error(w, http.StatusBadRequest, "bad_code")
		return
	}
	a.otp.mu.Lock()
	number := a.otp.number
	a.otp.mu.Unlock()
	if number == "" {
		httpx.JSON(w, http.StatusOK, map[string]string{"result": string(otp.Expired)})
		return
	}
	result, err := a.Verifier.Check(r.Context(), number, body.Code)
	switch {
	case errors.Is(err, otp.ErrTooMany):
		httpx.Error(w, http.StatusTooManyRequests, "too_many")
		return
	case err != nil:
		if a.Log != nil {
			a.Log.Error("code not checked")
		}
		httpx.Error(w, http.StatusBadGateway, "check_failed")
		return
	}
	if result == otp.OK {
		if err := a.Store.SetUserNumber(r.Context(), number); err != nil {
			a.fail(w, r, err)
			return
		}
	}
	if result != otp.Wrong {
		// Right or run out: either way this code is finished.
		a.otp.mu.Lock()
		a.otp.number = ""
		a.otp.mu.Unlock()
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"result": string(result)})
}
