package otp

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func fake(t *testing.T, status int, body string) (*Twilio, *http.Request) {
	t.Helper()
	seen := new(http.Request)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		*seen = *r
		w.WriteHeader(status)
		_, _ = w.Write([]byte(body))
	}))
	t.Cleanup(srv.Close)
	tw := NewTwilio("AC1", "token", "VA1")
	tw.BaseURL = srv.URL
	return tw, seen
}

func TestNewTwilioNeedsAllThree(t *testing.T) {
	if NewTwilio("AC1", "", "VA1") != nil || NewTwilio("", "t", "VA1") != nil || NewTwilio("AC1", "t", " ") != nil {
		t.Fatal("made a client with a value missing")
	}
}

func TestSend(t *testing.T) {
	tw, seen := fake(t, http.StatusCreated, `{"status":"pending"}`)
	if err := tw.Send(context.Background(), "+919876543210"); err != nil {
		t.Fatal(err)
	}
	user, pass, _ := seen.BasicAuth()
	if seen.URL.Path != "/v2/Services/VA1/Verifications" || user != "AC1" || pass != "token" {
		t.Errorf("request = %s as %s", seen.URL.Path, user)
	}
	if seen.Form.Get("To") != "+919876543210" || seen.Form.Get("Channel") != "sms" {
		t.Errorf("form = %v", seen.Form)
	}
	for status, want := range map[int]error{
		http.StatusBadRequest: ErrRefused, http.StatusForbidden: ErrRefused, http.StatusTooManyRequests: ErrTooMany,
	} {
		tw, _ := fake(t, status, `{}`)
		if err := tw.Send(context.Background(), "+919876543210"); !errors.Is(err, want) {
			t.Errorf("status %d: err = %v, want %v", status, err, want)
		}
	}
	tw, _ = fake(t, http.StatusInternalServerError, ``)
	if err := tw.Send(context.Background(), "+919876543210"); err == nil {
		t.Error("a failed send was reported as sent")
	}
}

func TestCheck(t *testing.T) {
	cases := []struct {
		status int
		body   string
		want   Result
	}{
		{http.StatusOK, `{"status":"approved"}`, OK},
		{http.StatusOK, `{"status":"pending"}`, Wrong},
		{http.StatusNotFound, `{}`, Expired},
	}
	for _, c := range cases {
		tw, seen := fake(t, c.status, c.body)
		got, err := tw.Check(context.Background(), "+919876543210", "123456")
		if err != nil || got != c.want {
			t.Errorf("status %d %s: got %q %v, want %q", c.status, c.body, got, err, c.want)
		}
		if seen.URL.Path != "/v2/Services/VA1/VerificationCheck" || seen.Form.Get("Code") != "123456" {
			t.Errorf("request = %s %v", seen.URL.Path, seen.Form)
		}
	}
	tw, _ := fake(t, http.StatusTooManyRequests, `{}`)
	if _, err := tw.Check(context.Background(), "+919876543210", "123456"); !errors.Is(err, ErrTooMany) {
		t.Errorf("err = %v", err)
	}
	tw, _ = fake(t, http.StatusOK, `not json`)
	if _, err := tw.Check(context.Background(), "+919876543210", "123456"); err == nil {
		t.Error("an unreadable reply passed")
	}
}
