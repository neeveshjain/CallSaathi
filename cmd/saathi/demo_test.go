package main

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/policy"
	"github.com/neeveshjain/CallSaathi/internal/store"
)

func TestSeedDemo(t *testing.T) {
	ctx := context.Background()
	db, err := store.Open(ctx, ":memory:", "pepper")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	seed, err := store.ReadSeed(filepath.Join("..", "..", "seed", "demo.json"))
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	if _, err := db.SeedIfEmpty(ctx, seed, "", "+912048565367", now); err != nil {
		t.Fatal(err)
	}
	if err := seedDemo(ctx, db, now); err != nil {
		t.Fatal(err)
	}

	calls, err := db.Calls(ctx, 50)
	if err != nil {
		t.Fatal(err)
	}
	if len(calls) != len(demoCalls) {
		t.Fatalf("got %d calls, want %d", len(calls), len(demoCalls))
	}
	outcomes, named := map[policy.Outcome]int{}, 0
	for _, c := range calls {
		if c.Gist == "" || c.DecidingRule == "" || c.Outcome == "" {
			t.Errorf("call from %s is missing its gist, rule or outcome", c.CallerNumber)
		}
		if c.StartedAt.After(now) {
			t.Errorf("a demo call is in the future")
		}
		outcomes[c.Outcome]++
		if c.ContactName != "" {
			named++
		}
	}
	// Enough variety to show what the app does with each kind of call.
	if outcomes[policy.Message] == 0 || outcomes[policy.Declined] == 0 || outcomes[policy.Scam] == 0 {
		t.Errorf("outcomes = %v", outcomes)
	}
	if named < 2 {
		t.Errorf("only %d calls are from saved people", named)
	}
	detail, err := db.Call(ctx, calls[0].ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(detail.Turns) < 3 {
		t.Errorf("newest call has %d turns", len(detail.Turns))
	}
	user, err := db.User(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if !user.SetupDone {
		t.Error("setup was not marked done")
	}
}
