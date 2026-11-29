// Package otp sends and checks the one-time code that proves a phone
// number belongs to the person setting the app up.
package otp

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Result is what a check of a typed code found.
type Result string

const (
	OK      Result = "ok"
	Wrong   Result = "wrong"
	Expired Result = "expired"
)

// ErrRefused means the provider would not send a code to this number: it
// is not a number it can text, or (on a trial account) not one it allows.
var ErrRefused = errors.New("otp: the provider refused this number")

// ErrTooMany means too many codes or attempts for this number for now.
var ErrTooMany = errors.New("otp: too many attempts")

// Twilio is Twilio Verify. Twilio makes the code, texts it and checks it;
// this server never sees or stores a code it did not get from the user.
type Twilio struct {
	AccountSID string
	AuthToken  string
	ServiceSID string
	// BaseURL is replaced in tests.
	BaseURL string
	Client  *http.Client
}

// NewTwilio returns nil unless all three values are present, so a caller
// can test for it.
func NewTwilio(accountSID, authToken, serviceSID string) *Twilio {
	for _, v := range []string{accountSID, authToken, serviceSID} {
		if strings.TrimSpace(v) == "" {
			return nil
		}
	}
	return &Twilio{
		AccountSID: accountSID, AuthToken: authToken, ServiceSID: serviceSID,
		BaseURL: "https://verify.twilio.com",
		Client:  &http.Client{Timeout: 15 * time.Second},
	}
}

// Send texts a code to number, which is in E.164.
func (t *Twilio) Send(ctx context.Context, number string) error {
	status, _, err := t.post(ctx, "Verifications", url.Values{"To": {number}, "Channel": {"sms"}})
	if err != nil {
		return err
	}
	switch status {
	case http.StatusCreated, http.StatusOK:
		return nil
	case http.StatusTooManyRequests:
		return ErrTooMany
	case http.StatusBadRequest, http.StatusForbidden:
		return ErrRefused
	}
	return fmt.Errorf("otp: send failed with status %d", status)
}

// Check asks whether code is the one sent to number.
func (t *Twilio) Check(ctx context.Context, number, code string) (Result, error) {
	status, body, err := t.post(ctx, "VerificationCheck", url.Values{"To": {number}, "Code": {code}})
	if err != nil {
		return "", err
	}
	switch status {
	case http.StatusOK:
		var out struct {
			Status string `json:"status"`
		}
		if err := json.Unmarshal(body, &out); err != nil {
			return "", fmt.Errorf("otp: unreadable reply: %w", err)
		}
		if out.Status == "approved" {
			return OK, nil
		}
		return Wrong, nil
	case http.StatusNotFound:
		// No live code for this number: it ran out, or was already used.
		return Expired, nil
	case http.StatusTooManyRequests:
		return "", ErrTooMany
	}
	return "", fmt.Errorf("otp: check failed with status %d", status)
}

func (t *Twilio) post(ctx context.Context, what string, form url.Values) (int, []byte, error) {
	endpoint := fmt.Sprintf("%s/v2/Services/%s/%s", t.BaseURL, url.PathEscape(t.ServiceSID), what)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return 0, nil, err
	}
	req.SetBasicAuth(t.AccountSID, t.AuthToken)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, err := t.Client.Do(req)
	if err != nil {
		// The error text can carry the URL; keep only that it failed.
		return 0, nil, errors.New("otp: could not reach the provider")
	}
	defer func() { _ = res.Body.Close() }()
	body, err := io.ReadAll(io.LimitReader(res.Body, 1<<16))
	if err != nil {
		return 0, nil, errors.New("otp: could not read the provider's reply")
	}
	return res.StatusCode, body, nil
}
