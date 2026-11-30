package httpx

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWeb(t *testing.T) {
	dir := t.TempDir()
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(os.WriteFile(filepath.Join(dir, "index.html"), []byte("<html><head></head>app</html>"), 0o600))
	must(os.Mkdir(filepath.Join(dir, "assets"), 0o700))
	must(os.WriteFile(filepath.Join(dir, "assets", "app.js"), []byte("js"), 0o600))
	// A file beside the web folder must stay out of reach.
	must(os.WriteFile(filepath.Join(filepath.Dir(dir), "secret.txt"), []byte("secret"), 0o600))

	h := Web(dir, map[string]string{"apiToken": "t</script>"})
	get := func(target string) (int, string) {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
		return rec.Code, rec.Body.String()
	}
	for _, target := range []string{"/", "/calls/123", "/assets"} {
		if code, body := get(target); code != http.StatusOK || !strings.Contains(body, "app") {
			t.Errorf("GET %s = %d %q, want the page", target, code, body)
		}
	}
	for _, target := range []string{"/../secret.txt", "/%2e%2e/secret.txt", "/assets/../../secret.txt"} {
		if _, body := get(target); strings.Contains(body, "secret") {
			t.Errorf("GET %s reached a file outside the web folder", target)
		}
	}
	// The page carries its settings, and a value cannot break out of them.
	if _, body := get("/"); !strings.Contains(body, `window.__CALLSAATHI__={"apiToken":"t\u003c/script\u003e"}</script></head>`) {
		t.Errorf("settings not handed to the page: %q", body)
	}
	if _, body := get("/index.html"); !strings.Contains(body, "__CALLSAATHI__") {
		t.Errorf("index.html served without its settings")
	}
	if code, body := get("/assets/app.js"); code != http.StatusOK || body != "js" {
		t.Errorf("file = %d %q", code, body)
	}
	for _, target := range []string{"/v1/nothing", "/internal/nothing"} {
		if code, body := get(target); code != http.StatusNotFound || !strings.Contains(body, "not_found") {
			t.Errorf("GET %s = %d %q, want a JSON 404", target, code, body)
		}
	}
}
