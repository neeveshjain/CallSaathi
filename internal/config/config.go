// Package config reads the prototype's settings from the environment.
// Secrets never live in the repository: copy .env.example to .env.
package config

import (
	"bufio"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/neeveshjain/CallSaathi/internal/phone"
)

// Config is everything the single binary needs to start.
type Config struct {
	// Env is "dev" or "prod". The prototype only runs as "dev".
	Env string
	// Addr is the listen address, e.g. ":3000".
	Addr string
	// DBPath is the SQLite file.
	DBPath string
	// RecordingsDir holds call audio. Demo data only: it is not encrypted.
	RecordingsDir string
	// SeedPath is the JSON file describing the one demo user.
	SeedPath string
	// AppAPIToken is the static bearer token the app sends.
	AppAPIToken string
	// AgentAPIToken is the shared secret the voice agent sends.
	AgentAPIToken string
	// HashPepper is mixed into phone-number hashes.
	HashPepper string
	// PublicURL is the public HTTPS base URL Exotel reaches, from a
	// Cloudflare quick tunnel.
	PublicURL string
	// Exotel credentials, for placing calls (put-through). Receiving a
	// call needs none of them.
	ExotelAccountSID string
	ExotelAPIKey     string
	ExotelAPIToken   string
	// ExotelSubdomain is the API host, e.g. "api.exotel.com".
	ExotelSubdomain string
	// AgentNumber is the Exotel number calls are forwarded to, in E.164.
	AgentNumber string
	// StreamSecret guards the media WebSocket; it goes in the URL Exotel
	// is given, so only Exotel can open a call stream.
	StreamSecret string
	// PutThrough lets the agent hand a call to the user's handset. It
	// needs two more steps in the Exotel flow (see specs/BUILD_PLAN.md), so it
	// is off until PUT_THROUGH=on.
	PutThrough bool
	// The AI vendors (ADR-010). Without a key that part is switched off.
	OpenAIKey       string
	OpenAITextModel string
	OpenAISpeech    string
	DeepgramKey     string
	// WebDir is the browser build of the app (`expo export --platform
	// web`). When set, the server serves it at /, next to the API.
	WebDir string
	// DemoData is demo mode: the server runs on its own database file,
	// filled with invented calls, and skips setup. See DemoMode.
	DemoData bool
}

// DemoMode reports whether the server should show invented data. It does
// when nobody has configured it: no APP_API_TOKEN, which is what a missing
// .env looks like. DEMO_DATA=on or DEMO_DATA=off settles it either way.
// Call it before EnsureSecrets, which fills APP_API_TOKEN in.
func DemoMode() bool {
	switch get("DEMO_DATA", "") {
	case "on":
		return true
	case "off":
		return false
	}
	return get("APP_API_TOKEN", "") == ""
}

// DemoDBPath is the database demo mode uses: a file of its own beside
// the real one, so invented rows never mix with a user's data.
func DemoDBPath(real string) string {
	return filepath.Join(filepath.Dir(real), "demo.db")
}

// LoadDotEnv sets variables from a KEY=VALUE file without overriding ones
// already present in the environment. A missing file is not an error.
func LoadDotEnv(path string) error {
	f, err := os.Open(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	defer func() { _ = f.Close() }()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key = strings.TrimSpace(key)
		value = strings.Trim(strings.TrimSpace(value), `"'`)
		if _, set := os.LookupEnv(key); !set {
			if err := os.Setenv(key, value); err != nil {
				return err
			}
		}
	}
	return sc.Err()
}

func get(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}

// FromEnv builds a Config and checks what must be present to start.
// Exotel and vendor settings are optional until a real call is placed.
func FromEnv() (Config, error) {
	c := Config{
		Env:              get("ENV", "dev"),
		Addr:             get("ADDR", ":3000"),
		DBPath:           get("DB_PATH", "data/saathi.db"),
		RecordingsDir:    get("RECORDINGS_DIR", "data/recordings"),
		SeedPath:         get("SEED_PATH", "seed/demo.json"),
		AppAPIToken:      get("APP_API_TOKEN", ""),
		AgentAPIToken:    get("AGENT_API_TOKEN", ""),
		HashPepper:       get("HASH_PEPPER", ""),
		PublicURL:        get("PUBLIC_URL", ""),
		ExotelAccountSID: get("EXOTEL_ACCOUNT_SID", ""),
		ExotelAPIKey:     get("EXOTEL_API_KEY", ""),
		ExotelAPIToken:   get("EXOTEL_API_TOKEN", ""),
		ExotelSubdomain:  get("EXOTEL_SUBDOMAIN", "api.exotel.com"),
		StreamSecret:     get("STREAM_SECRET", ""),
		PutThrough:       get("PUT_THROUGH", "") == "on",
		OpenAIKey:        get("OPENAI_API_KEY", ""),
		OpenAITextModel:  get("OPENAI_TEXT_MODEL", ""),
		OpenAISpeech:     get("OPENAI_SPEECH_MODEL", ""),
		DeepgramKey:      get("DEEPGRAM_API_KEY", ""),
		WebDir:           get("WEB_DIR", ""),
	}
	// Numbers may be typed the way they are dialled (02048565367).
	for _, n := range []struct {
		key string
		dst *string
	}{{"EXOTEL_NUMBER", &c.AgentNumber}} {
		raw := get(n.key, "")
		if raw == "" {
			continue
		}
		e164, err := phone.Normalize(raw)
		if err != nil {
			return c, fmt.Errorf("%s: %w", n.key, err)
		}
		*n.dst = e164
	}
	var missing []string
	if c.AppAPIToken == "" {
		missing = append(missing, "APP_API_TOKEN")
	}
	if c.AgentAPIToken == "" {
		missing = append(missing, "AGENT_API_TOKEN")
	}
	if c.HashPepper == "" {
		missing = append(missing, "HASH_PEPPER")
	}
	if len(missing) > 0 {
		return c, fmt.Errorf("missing required settings: %s (see .env.example)", strings.Join(missing, ", "))
	}
	return c, nil
}
