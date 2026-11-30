package main

import (
	"context"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/policy"
	"github.com/neeveshjain/CallSaathi/internal/store"
)

// demoCall is one invented call for a first look at the app.
type demoCall struct {
	ago      time.Duration
	from     string
	seconds  int
	category policy.Category
	outcome  policy.Outcome
	rule     string
	tier     policy.ScamTier
	gist     string
	claimed  string
	asked    string
	caller   string
	message  string
	turns    []string // agent, caller, agent, …
}

// The numbers are invented; two belong to people in seed/demo.json.
var demoCalls = []demoCall{
	{
		ago: 25 * time.Minute, from: "+919876500011", seconds: 41,
		category: policy.FamilyFriends, outcome: policy.Message, rule: "default:family_friends",
		gist:   "Your mother wants you to call her back about Sunday lunch.",
		caller: "Amma", message: "Call me back about Sunday lunch.",
		turns: []string{
			"Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?",
			"It's his mother. Ask him to call me back about Sunday lunch.",
			"I'll tell him to call you back about Sunday lunch. Goodbye.",
		},
	},
	{
		ago: 70 * time.Minute, from: "+914045678901", seconds: 22,
		category: policy.Sales, outcome: policy.Declined, rule: "order:sales",
		gist: "A sales call about a credit card upgrade.",
		turns: []string{
			"Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?",
			"I'm calling with a pre-approved credit card upgrade offer.",
			"He doesn't take sales calls. Please remove this number from your list. Goodbye.",
		},
	},
	{
		ago: 2 * time.Hour, from: "+918045612378", seconds: 35,
		category: policy.Institution, outcome: policy.Scam, rule: "order:scam", tier: policy.LikelyScam,
		gist:    "Claimed to be from your bank and asked for an OTP.",
		claimed: "your bank's fraud team", asked: "the OTP sent to your phone",
		turns: []string{
			"Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?",
			"This is the bank's fraud team. His account will be blocked today unless he shares the OTP we just sent.",
			"A bank never asks for an OTP on a call. I'm ending this call.",
		},
	},
	{
		ago: 3 * time.Hour, from: "+919820012345", seconds: 30,
		category: policy.Delivery, outcome: policy.Message, rule: "default:unknown",
		gist:   "A courier has a parcel for you and will come again tomorrow before noon.",
		caller: "Courier", message: "Parcel at the gate; will try again tomorrow before noon.",
		turns: []string{
			"Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?",
			"Courier. I have a parcel but nobody is at the gate. I'll come again tomorrow before noon.",
			"I'll let him know you'll come again tomorrow before noon. Thank you.",
		},
	},
	{
		ago: 5 * time.Hour, from: "+919876548832", seconds: 48,
		category: policy.Work, outcome: policy.Message, rule: "order:urgent",
		gist:   "Priya needs the revised quote before her client call today.",
		caller: "Priya Sharma", message: "Send the revised quote before the client call today.",
		turns: []string{
			"Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?",
			"It's Priya from work. I need the revised quote before my client call today.",
			"I'll tell him you need the revised quote before your client call today. Goodbye.",
		},
	},
}

// demoEarlier are calls from before today, for the Calls list's history.
var demoEarlier = []demoCall{
	{
		ago: 26 * time.Hour, from: "+919876543210", seconds: 37,
		category: policy.FamilyFriends, outcome: policy.Message, rule: "default:family_friends",
		gist:   "Rahul asked whether you are coming to the match on Saturday.",
		caller: "Rahul Mehta", message: "Are you coming to the match on Saturday?",
		turns: []string{
			"Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?",
			"It's Rahul. Ask him if he's coming to the match on Saturday.",
			"I'll ask him about Saturday's match. Goodbye.",
		},
	},
	{
		ago: 30 * time.Hour, from: "+912261234567", seconds: 19,
		category: policy.Recruiter, outcome: policy.Declined, rule: "order:sales",
		gist: "A recruiter with a job opening. You are not looking.",
		turns: []string{
			"Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?",
			"I'm a recruiter with an opening that matches his profile.",
			"He isn't looking for a new role at the moment. Thank you for calling. Goodbye.",
		},
	},
}

// What Saathi knows, as if the user had said each of these.
var demoFacts = []store.Fact{
	{Section: "hours", Text: "You work from 10 am to 7 pm on weekdays."},
	{Section: "routines", Text: "You are at the gym from 7 to 8 on weekday mornings."},
	{Section: "interests", Text: "You are looking for a two-bedroom flat to rent in Baner."},
	{Section: "expected", Text: "A call from the bank about your home loan papers."},
}

// seedDemo fills a freshly seeded database with invented calls, things
// Saathi knows, reminders and blocked numbers, and marks setup as
// finished, so every screen has something to show. It runs in demo mode
// only (config.DemoMode), on the demo database, never for a real user.
func seedDemo(ctx context.Context, db *store.Store, now time.Time) error {
	for _, c := range demoEarlier {
		if _, err := addDemoCall(ctx, db, c, now.Add(-c.ago)); err != nil {
			return err
		}
	}
	ids, err := addDemoCalls(ctx, db, now)
	if err != nil {
		return err
	}
	for _, f := range demoFacts {
		f.Source, f.CreatedAt = "said", now.Add(-48*time.Hour)
		if _, err := db.AddFact(ctx, f); err != nil {
			return err
		}
	}
	// One reminder waiting for a yes on Home, taken from Priya's call, and
	// one already saved.
	// Due a few hours from now, whatever the hour and the server's time zone.
	soon := now.Add(3 * time.Hour).Truncate(30 * time.Minute)
	reminders := []store.Reminder{
		{CallID: ids[len(ids)-1], From: "Priya Sharma", Text: "Send Priya the revised quote", DueAt: soon, State: "suggested"},
		{CallID: ids[0], From: "Amma", Text: "Call Amma back about Sunday lunch", DueAt: soon.Add(2 * time.Hour), State: "saved"},
	}
	for _, r := range reminders {
		r.CreatedAt = now
		if _, err := db.AddReminder(ctx, r); err != nil {
			return err
		}
	}
	// The scam caller is blocked for a month, as a real one would be, and
	// one number is blocked by hand.
	until := now.Add(30 * 24 * time.Hour)
	if _, err := db.AddBlock(ctx, "+918045612378", "scam", now, &until); err != nil {
		return err
	}
	if _, err := db.AddBlock(ctx, "+911409876543", "user", now.Add(-72*time.Hour), nil); err != nil {
		return err
	}
	return db.SetSetupDone(ctx, true)
}

// demoTimes gives each demo call a time earlier today. Home shows today's
// calls only, so when the day is younger than the oldest call's age the
// calls are squeezed in between midnight and now, in the same order.
func demoTimes(now time.Time) []time.Time {
	midnight := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	oldest := time.Duration(0)
	for _, c := range demoCalls {
		oldest = max(oldest, c.ago)
	}
	today, scale := now.Sub(midnight), 1.0
	if oldest >= today {
		scale = float64(today) / float64(oldest+time.Minute)
	}
	times := make([]time.Time, len(demoCalls))
	for i, c := range demoCalls {
		times[i] = now.Add(-time.Duration(float64(c.ago) * scale))
	}
	return times
}

// refreshDemo adds the demo calls again when a demo database has no call
// from today (it was first started on an earlier day), so Home is never
// empty when the demo is opened. Older calls stay in the Calls list.
func refreshDemo(ctx context.Context, db *store.Store, now time.Time) (bool, error) {
	latest, any, err := db.LatestCallStart(ctx)
	if err != nil {
		return false, err
	}
	midnight := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	if any && !latest.Before(midnight) {
		return false, nil
	}
	_, err = addDemoCalls(ctx, db, now)
	return true, err
}

// addDemoCalls adds today's calls and returns their ids, newest first.
func addDemoCalls(ctx context.Context, db *store.Store, now time.Time) ([]string, error) {
	times := demoTimes(now)
	ids := make([]string, len(demoCalls))
	for i, c := range demoCalls {
		id, err := addDemoCall(ctx, db, c, times[i])
		if err != nil {
			return nil, err
		}
		ids[i] = id
	}
	return ids, nil
}

func addDemoCall(ctx context.Context, db *store.Store, c demoCall, at time.Time) (string, error) {
	contactID := ""
	if _, contact, err := db.LookupCaller(ctx, c.from, at); err != nil {
		return "", err
	} else if contact != nil {
		contactID = contact.ID
	}
	id, err := db.StartCall(ctx, c.from, contactID, policy.Backup, at)
	if err != nil {
		return "", err
	}
	for i, text := range c.turns {
		speaker := "agent"
		if i%2 == 1 {
			speaker = "caller"
		}
		if err := db.AppendTurn(ctx, id, speaker, text, at.Add(time.Duration(i*8)*time.Second)); err != nil {
			return "", err
		}
	}
	if err := db.FinishCall(ctx, id, store.CallEnd{
		Duration: time.Duration(c.seconds) * time.Second, Language: "en",
		Category: c.category, Outcome: c.outcome, DecidingRule: c.rule, ScamTier: c.tier,
		Gist: c.gist, ScamClaimed: c.claimed, ScamAskedFor: c.asked,
	}); err != nil {
		return "", err
	}
	if c.message != "" {
		if err := db.SaveMessage(ctx, id, store.Message{Caller: c.caller, Body: c.message}); err != nil {
			return "", err
		}
	}
	return id, nil
}
