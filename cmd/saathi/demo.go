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
		gist:   "Priya needs the revised quote before her 5 pm client call.",
		caller: "Priya Sharma", message: "Send the revised quote before 5 pm.",
		turns: []string{
			"Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?",
			"It's Priya from work. I need the revised quote before my 5 pm client call.",
			"I'll tell him you need the revised quote before 5 pm. Goodbye.",
		},
	},
}

// seedDemo fills a freshly seeded database with a few invented calls and
// marks setup as finished, so the app opens on Home with something to
// show. It is for the Docker demo (DEMO_DATA=on), never for a real user.
func seedDemo(ctx context.Context, db *store.Store, now time.Time) error {
	for _, c := range demoCalls {
		at := now.Add(-c.ago)
		contactID := ""
		if _, contact, err := db.LookupCaller(ctx, c.from, at); err != nil {
			return err
		} else if contact != nil {
			contactID = contact.ID
		}
		id, err := db.StartCall(ctx, c.from, contactID, policy.Backup, at)
		if err != nil {
			return err
		}
		for i, text := range c.turns {
			speaker := "agent"
			if i%2 == 1 {
				speaker = "caller"
			}
			if err := db.AppendTurn(ctx, id, speaker, text, at.Add(time.Duration(i*8)*time.Second)); err != nil {
				return err
			}
		}
		if err := db.FinishCall(ctx, id, store.CallEnd{
			Duration: time.Duration(c.seconds) * time.Second, Language: "en",
			Category: c.category, Outcome: c.outcome, DecidingRule: c.rule, ScamTier: c.tier,
			Gist: c.gist, ScamClaimed: c.claimed, ScamAskedFor: c.asked,
		}); err != nil {
			return err
		}
		if c.message != "" {
			if err := db.SaveMessage(ctx, id, store.Message{Caller: c.caller, Body: c.message}); err != nil {
				return err
			}
		}
	}
	return db.SetSetupDone(ctx, true)
}
