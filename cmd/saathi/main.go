// Command saathi is the CallSaathi prototype backend: one binary holding
// the modules that TECH_SPEC §5 describes as separate services.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/ai"
	"github.com/neeveshjain/CallSaathi/internal/api"
	"github.com/neeveshjain/CallSaathi/internal/config"
	"github.com/neeveshjain/CallSaathi/internal/httpx"
	"github.com/neeveshjain/CallSaathi/internal/logging"
	"github.com/neeveshjain/CallSaathi/internal/store"
)

func main() {
	log := logging.New(os.Stdout)
	if err := run(log); err != nil {
		log.Error("stopped", "error", err.Error())
		os.Exit(1)
	}
}

func run(log *slog.Logger) error {
	if err := config.LoadDotEnv(".env"); err != nil {
		return err
	}
	// Decided first: making the secrets below fills APP_API_TOKEN in.
	demo := config.DemoMode()
	// With no .env the server makes the secrets only it needs to know, so
	// it starts on a fresh clone. Keys for other services are never made up.
	made, err := config.EnsureSecrets(config.SecretsPath())
	if err != nil {
		return err
	}
	cfg, err := config.FromEnv()
	if err != nil {
		return err
	}
	if demo {
		cfg.DemoData, cfg.DBPath = true, config.DemoDBPath(cfg.DBPath)
		log.Info("demo mode: showing invented data; add a .env to run on real data", "db", cfg.DBPath)
	}
	if len(made) > 0 {
		log.Info("made new secrets", "names", strings.Join(made, ","), "file", config.SecretsPath())
		// Saved numbers are stored hashed with HASH_PEPPER. A new one beside
		// an old database means the .env it was made with has gone.
		if _, err := os.Stat(cfg.DBPath); err == nil && strings.Contains(strings.Join(made, ","), "HASH_PEPPER") {
			log.Warn("new HASH_PEPPER with an existing database: saved and blocked numbers will no longer match callers; restore the old .env to fix")
		}
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	if dir := filepath.Dir(cfg.DBPath); dir != "." {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return err
		}
	}
	db, err := store.Open(ctx, cfg.DBPath, cfg.HashPepper)
	if err != nil {
		return err
	}
	defer func() { _ = db.Close() }()
	if err := seed(ctx, log, db, cfg); err != nil {
		return err
	}

	app := &api.API{
		Store: db, Log: log, AppToken: cfg.AppAPIToken, AgentToken: cfg.AgentAPIToken,
		RecordingsDir: cfg.RecordingsDir, PutThrough: cfg.PutThrough,
		Demo:   cfg.DemoData,
		Reseed: func(ctx context.Context) error { return seed(ctx, log, db, cfg) },
	}
	// A nil pointer inside an interface is not nil, so each service is
	// attached only when its key is present.
	if openai := ai.NewOpenAI(cfg.OpenAIKey, cfg.OpenAITextModel, cfg.OpenAISpeech); openai != nil {
		app.Interpreter, app.Speaker, app.Guard = openai, openai, openai
	}
	if deepgram := ai.NewDeepgram(cfg.DeepgramKey); deepgram != nil {
		app.Transcriber = deepgram
	}
	log.Info("ai services",
		"understanding", app.Interpreter != nil, "scam_check", app.Guard != nil,
		"speech", app.Speaker != nil, "recognition", app.Transcriber != nil)

	// Recordings and transcripts older than the user keeps them are
	// deleted at start-up and every hour after.
	go func() {
		tick := time.NewTicker(time.Hour)
		defer tick.Stop()
		for {
			if err := app.Purge(ctx); err != nil {
				log.Error("retention purge failed")
			}
			select {
			case <-ctx.Done():
				return
			case <-tick.C:
			}
		}
	}()

	mount := []func(*http.ServeMux){app.Mount}
	if cfg.WebDir != "" {
		if _, err := os.Stat(filepath.Join(cfg.WebDir, "index.html")); err != nil {
			return fmt.Errorf("WEB_DIR has no index.html: %s", cfg.WebDir)
		}
		// The page is told where its API is and which token to send. A
		// browser build cannot hold these: it is made before they exist.
		web := map[string]string{"apiUrl": "/", "apiToken": cfg.AppAPIToken, "agentNumber": cfg.AgentNumber}
		// Every API route is more specific than "/", so this takes only
		// what nothing else claims.
		mount = append(mount, func(mux *http.ServeMux) { mux.Handle("GET /", httpx.Web(cfg.WebDir, web)) })
		log.Info("serving the app for browsers", "dir", cfg.WebDir)
	}

	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           httpx.NewRouter(httpx.Deps{Log: log, Mount: mount}),
		ReadHeaderTimeout: 5 * time.Second,
	}

	errc := make(chan error, 1)
	go func() {
		log.Info("listening", "addr", cfg.Addr, "env", cfg.Env)
		errc <- srv.ListenAndServe()
	}()

	select {
	case err := <-errc:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		log.Info("shutting down")
		return srv.Shutdown(shutdown)
	}
}

// seed creates the one demo user the first time the binary runs.
func seed(ctx context.Context, log *slog.Logger, db *store.Store, cfg config.Config) error {
	if cfg.AgentNumber == "" {
		// The app still runs; only the forwarding codes in setup need it.
		log.Warn("EXOTEL_NUMBER is not set: setup cannot show the number to forward calls to")
	}
	data, err := store.ReadSeed(cfg.SeedPath)
	if err != nil {
		return err
	}
	// Neither the user's name nor their number is configured here. The
	// app sends both: the number from the verify step, the name from "What
	// should callers call you?". Until then the agent names nobody.
	if !cfg.DemoData {
		data.User.Name = ""
	}
	seeded, err := db.SeedIfEmpty(ctx, data, "", cfg.AgentNumber, time.Now())
	if err != nil {
		return err
	}
	if !seeded {
		if cfg.DemoData {
			// A demo started on an earlier day: give Home today's calls.
			added, err := refreshDemo(ctx, db, time.Now())
			if err != nil {
				return err
			}
			if added {
				log.Info("added demo calls for today")
			}
		}
		return nil
	}
	log.Info("seeded the demo user")
	if cfg.DemoData {
		// The demo keeps the seed file's invented name and adds calls.
		if err := seedDemo(ctx, db, time.Now()); err != nil {
			return err
		}
		log.Info("added demo calls")
	}
	return nil
}
