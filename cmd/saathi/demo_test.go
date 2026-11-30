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
	if want := len(demoCalls) + len(demoEarlier); len(calls) != want {
		t.Fatalf("got %d calls, want %d", len(calls), want)
	}
	outcomes, named := map[policy.Outcome]int{}, 0
	for _, c := range calls {
		if c.Gist == "" || c.DecidingRule == "" || c.Outcome == "" {
			t.Errorf("call from %s is missing its gist, rule or outcome", c.CallerNumber)
		}
		if c.StartedAt.After(now.Add(time.Second)) {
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
	// The other screens have something to show too.
	facts, err := db.Facts(ctx)
	if err != nil || len(facts) != len(demoFacts) {
		t.Errorf("facts = %d, %v", len(facts), err)
	}
	for _, state := range []string{"suggested", "saved"} {
		got, err := db.Reminders(ctx, state)
		if err != nil || len(got) != 1 {
			t.Errorf("%s reminders = %d, %v", state, len(got), err)
		} else if !got[0].DueAt.After(now) {
			t.Errorf("the %s reminder is already due", state)
		}
	}
	blocks, err := db.Blocks(ctx, now)
	if err != nil || len(blocks) != 2 {
		t.Errorf("blocks = %d, %v", len(blocks), err)
	}
	// Some history from before today, for the Calls list.
	midnight := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	if oldest := calls[len(calls)-1]; !oldest.StartedAt.Before(midnight) {
		t.Error("no call from before today")
	}
}

func TestDemoCallsAreAlwaysToday(t *testing.T) {
	day := time.Date(2026, 11, 30, 0, 0, 0, 0, time.UTC)
	for _, sinceMidnight := range []time.Duration{20 * time.Second, 10 * time.Minute, 3 * time.Hour, 14 * time.Hour} {
		now := day.Add(sinceMidnight)
		times := demoTimes(now)
		for i, at := range times {
			if at.Before(day) || at.After(now) {
				t.Errorf("%v after midnight: call %d is at %v, outside today", sinceMidnight, i, at)
			}
			if i > 0 && !at.Before(times[i-1]) {
				t.Errorf("%v after midnight: call %d is not older than the one before", sinceMidnight, i)
			}
		}
	}
}

func TestRefreshDemoOnlyWhenTodayIsEmpty(t *testing.T) {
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
	yesterday := time.Now().Add(-24 * time.Hour)
	if _, err := db.SeedIfEmpty(ctx, seed, "", "+912048565367", yesterday); err != nil {
		t.Fatal(err)
	}
	if err := seedDemo(ctx, db, yesterday); err != nil {
		t.Fatal(err)
	}
	// Started again the next day: today's calls are added, once.
	for i, want := range []bool{true, false} {
		added, err := refreshDemo(ctx, db, time.Now())
		if err != nil || added != want {
			t.Fatalf("start %d: added = %v, %v; want %v", i+1, added, err, want)
		}
	}
	calls, err := db.Calls(ctx, 50)
	if err != nil {
		t.Fatal(err)
	}
	if want := 2*len(demoCalls) + len(demoEarlier); len(calls) != want {
		t.Errorf("got %d calls, want %d", len(calls), want)
	}
}
