package config

import (
	"bufio"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// generated are the secrets this program can make for itself: nobody
// outside it has to know them. Keys for other services cannot be made up
// and are never generated.
var generated = []string{"APP_API_TOKEN", "AGENT_API_TOKEN", "HASH_PEPPER", "STREAM_SECRET"}

// SecretsPath is where generated secrets are kept: beside the database,
// so they live and die with the data they protect.
func SecretsPath() string {
	return filepath.Join(filepath.Dir(get("DB_PATH", "data/saathi.db")), "secrets.env")
}

// EnsureSecrets lets the server start with no .env file. Each secret in
// `generated` that the environment does not supply is read from path; one
// that is in neither place is made at random and added to the file. A
// value from the environment or .env always wins. It reports the names it
// made, never their values.
func EnsureSecrets(path string) ([]string, error) {
	stored, err := readSecrets(path)
	if err != nil {
		return nil, err
	}
	var made []string
	for _, name := range generated {
		if os.Getenv(name) != "" {
			continue
		}
		value := stored[name]
		if value == "" {
			raw := make([]byte, 32)
			if _, err := rand.Read(raw); err != nil {
				return nil, err
			}
			value = hex.EncodeToString(raw)
			stored[name] = value
			made = append(made, name)
		}
		if err := os.Setenv(name, value); err != nil {
			return nil, err
		}
	}
	if len(made) == 0 {
		return nil, nil
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, err
	}
	var b strings.Builder
	b.WriteString("# Made by the CallSaathi server because no .env supplied these.\n")
	b.WriteString("# The voice agent reads this file too. Do not commit it.\n")
	for _, name := range generated {
		if stored[name] != "" {
			fmt.Fprintf(&b, "%s=%s\n", name, stored[name])
		}
	}
	// Written whole and moved into place, so a reader never sees half a file.
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, []byte(b.String()), 0o600); err != nil {
		return nil, err
	}
	return made, os.Rename(tmp, path)
}

// readSecrets returns the generated secrets already in the file. A
// missing file is an empty one. Only the names in `generated` are read.
func readSecrets(path string) (map[string]string, error) {
	out := map[string]string{}
	f, err := os.Open(path)
	if errors.Is(err, os.ErrNotExist) {
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	defer func() { _ = f.Close() }()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		key, value, ok := strings.Cut(strings.TrimSpace(sc.Text()), "=")
		if !ok {
			continue
		}
		for _, name := range generated {
			if key == name {
				out[name] = strings.TrimSpace(value)
			}
		}
	}
	return out, sc.Err()
}
