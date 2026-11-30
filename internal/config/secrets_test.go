package config

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestEnsureSecretsLetsTheServerStartWithNoEnvFile(t *testing.T) {
	for _, name := range generated {
		t.Setenv(name, "")
	}
	path := filepath.Join(t.TempDir(), "data", "secrets.env")

	made, err := EnsureSecrets(path)
	if err != nil {
		t.Fatal(err)
	}
	if len(made) != len(generated) {
		t.Fatalf("made %v, want all of %v", made, generated)
	}
	if _, err := FromEnv(); err != nil {
		t.Fatalf("the server still cannot start: %v", err)
	}
	first := map[string]string{}
	for _, name := range generated {
		first[name] = os.Getenv(name)
		if len(first[name]) != 64 {
			t.Errorf("%s is %d characters, want 64", name, len(first[name]))
		}
	}
	if first["APP_API_TOKEN"] == first["AGENT_API_TOKEN"] {
		t.Error("two secrets are the same")
	}
	info, err := os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode().Perm() != 0o600 {
		t.Errorf("file mode is %o, want 600", info.Mode().Perm())
	}

	// The next start reads the same values back and makes nothing new.
	for _, name := range generated {
		t.Setenv(name, "")
	}
	made, err = EnsureSecrets(path)
	if err != nil || len(made) != 0 {
		t.Fatalf("second start made %v, %v", made, err)
	}
	for _, name := range generated {
		if os.Getenv(name) != first[name] {
			t.Errorf("%s changed between starts", name)
		}
	}
}

func TestEnsureSecretsNeverReplacesAValueThatWasSupplied(t *testing.T) {
	for _, name := range generated {
		t.Setenv(name, "")
	}
	t.Setenv("APP_API_TOKEN", "from-dot-env")
	path := filepath.Join(t.TempDir(), "secrets.env")
	made, err := EnsureSecrets(path)
	if err != nil {
		t.Fatal(err)
	}
	if os.Getenv("APP_API_TOKEN") != "from-dot-env" {
		t.Error("a supplied value was replaced")
	}
	if strings.Contains(strings.Join(made, " "), "APP_API_TOKEN") {
		t.Errorf("made %v", made)
	}
	body, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(body), "APP_API_TOKEN") || strings.Contains(string(body), "from-dot-env") {
		t.Error("a supplied value was written to the generated file")
	}
	if !strings.Contains(string(body), "AGENT_API_TOKEN=") {
		t.Error("the missing secrets were not written")
	}
}

func TestSecretsPathIsBesideTheDatabase(t *testing.T) {
	t.Setenv("DB_PATH", "/data/saathi.db")
	if got := SecretsPath(); got != "/data/secrets.env" {
		t.Errorf("got %q", got)
	}
}

func TestDemoModeIsOnOnlyWhenNothingIsConfigured(t *testing.T) {
	cases := []struct {
		token, flag string
		want        bool
	}{
		{"", "", true},           // no .env at all
		{"change-me", "", false}, // a .env supplied the token
		{"change-me", "on", true},
		{"", "off", false},
	}
	for _, c := range cases {
		t.Setenv("APP_API_TOKEN", c.token)
		t.Setenv("DEMO_DATA", c.flag)
		if got := DemoMode(); got != c.want {
			t.Errorf("token %q, DEMO_DATA %q: demo = %v, want %v", c.token, c.flag, got, c.want)
		}
	}
	if got := DemoDBPath("/data/saathi.db"); got != "/data/demo.db" {
		t.Errorf("demo database = %q", got)
	}
}
