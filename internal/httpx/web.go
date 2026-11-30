package httpx

import (
	"bytes"
	"encoding/json"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
)

// Web serves the browser build of the app from dir: the files `expo
// export --platform web` writes. A path that is not a file gets the page,
// so the app can be opened or reloaded at any of its screens. API paths
// never fall back to the page: an unknown one is a JSON 404.
//
// settings is handed to the page as window.__CALLSAATHI__. It carries the
// app's API token, so whoever can open the page can use the API: this is
// for a demo on one machine, not for a public address.
func Web(dir string, settings map[string]string) http.Handler {
	files := http.FileServer(http.Dir(dir))
	// json.Marshal escapes <, > and &, so a value cannot close the script.
	values, _ := json.Marshal(settings)
	script := []byte("<script>window.__CALLSAATHI__=" + string(values) + "</script></head>")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/v1/") || strings.HasPrefix(r.URL.Path, "/internal/") {
			Error(w, http.StatusNotFound, "not_found")
			return
		}
		// path.Clean on a rooted path cannot climb above dir.
		name := filepath.Join(dir, filepath.FromSlash(path.Clean("/"+r.URL.Path)))
		if info, err := os.Stat(name); err == nil && !info.IsDir() && filepath.Base(name) != "index.html" {
			files.ServeHTTP(w, r)
			return
		}
		page, err := os.ReadFile(filepath.Join(dir, "index.html"))
		if err != nil {
			Error(w, http.StatusInternalServerError, "internal")
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		// The page names the current bundle and holds a token: never cached.
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(bytes.Replace(page, []byte("</head>"), script, 1))
	})
}
