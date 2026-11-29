# CallSaathi End-to-End User Experience Spec

28 November 2026 · Neevesh Jain

Companion to [PRODUCT_SPEC.md](./PRODUCT_SPEC.md). The product spec says what CallSaathi does and why. This document says what it is like to use, minute by minute, from the first ring of an unknown number to the day a user deletes their account.

## Summary

CallSaathi is a voice-first product whose main interface is a phone call the user is not on. Most of the experience happens while the user is looking away: in a meeting, asleep, or in another city. That makes this spec different from a normal UX document. The screens matter less than the thirty seconds a caller spends with the agent, the ten seconds in which an alert reaches a worried son, and the one sentence a user says to fix a mistake.

This document covers four audiences of the experience — the professional, the senior, the family guardian and the caller — across nine lifecycle stages, with **229 user stories** in 19 epics, each traced to a requirement in the product spec.

| Aspect | Position taken here |
| --- | --- |
| Primary surface | The spoken conversation. Screens serve consent, review and recovery |
| Unit of experience | One handled call, end to end: ring, conversation, outcome, report, correction |
| Hardest moment | The ten seconds after a scam call ends, for a frightened senior and a distant child |
| Most common moment | A digest at 1 pm that must be understood in under thirty seconds |
| Success feeling | "It did what I would have done, and told me in words I'd have used" |
| Failure feeling | "It spoke for me and got it wrong, and I found out too late" |

### How to read this document

| Convention | Meaning |
| --- | --- |
| `US-<EPIC>-<n>` | A user story. Stable ID, referenced by design, engineering and QA |
| **Traces** | The product spec requirement IDs the story depends on. A story with no trace is new here and is flagged **(new)** |
| **Phase** | The release phase from the product spec: P0 Foundations, P1 Screen, P2 Protect, P3 Act |
| Priority | **Must** ships in that phase, **Should** ships if the phase allows, **Could** is a candidate for the next |
| "The agent" | The voice. "The app" is the Android companion. "Saathi" is what users call it |

Stories are written from the actor's view and are testable. Acceptance criteria state the observable behaviour, not the implementation.

## Actors and what they believe

The four actors hold different mental models, and most experience failures come from designing for one and shipping to another.

| Actor | What they think CallSaathi is | What they fear | What they will never do |
| --- | --- | --- | --- |
| Rohan, professional | "A secretary for my phone" | Missing the client, the courier, the hospital | Read a transcript during a meeting |
| Amma, senior | "Something my son set up that answers strangers" | Being tricked, and being a burden | Open a settings menu or scroll a list |
| Rohan, as guardian | "A smoke alarm for my mother's phone" | Finding out about a scam a day late | Accept a product that reads her private calls |
| The caller | "A person, or maybe a machine, that answers Rohan's phone" | Wasting a call on a robot | Stay on the line for ninety seconds |

Two consequences run through the whole design.

- **The senior never configures anything.** Every senior-facing setting must be reachable by one sentence spoken to the agent, or by the guardian with the senior's consent and knowledge.
- **The caller is an unwilling participant.** They did not choose this product, cannot see a screen, and will hang up. Their experience budget is one greeting, two questions and under a minute.

## Experience principles

These extend the seven product principles into design rules. When two conflict, the higher one wins.

1. **Heard, not read.** If an outcome matters within the hour, it is spoken. Text is the record, never the only channel.
2. **Answer first, detail after.** Every spoken report leads with the count and the one thing needing action. Detail comes on request.
3. **One sentence should fix it.** Any wrong outcome can be corrected by speaking one sentence, and the correction becomes a visible rule.
4. **Show the rule, not the reasoning.** The user is told "I declined it because you blocked loan calls", never a confidence score or a model explanation.
5. **No dead ends for the caller.** Every conversation ends with the caller knowing what happens next, even when the service is broken.
6. **Calm beats urgent.** Alerts to seniors are slow and reassuring. Only the guardian's alert carries alarm.
7. **Visible by default, for the protected person.** The senior always knows who is linked, what they see, and how to end it, without being asked.

## The lifecycle

Nine stages. Most users loop in stages 5 and 6 for months; stages 7 to 9 are where trust is kept or lost.

```mermaid
flowchart TD
    S1["1 · Discover<br/>a missed call, a scam story, a child's worry"]
    S2["2 · Install and verify<br/>number, OTP, language"]
    S3["3 · Grant and forward<br/>four permissions, operator codes, test call"]
    S4["4 · Teach<br/>hours, priority people, blocked categories, demo call"]
    S5["5 · Live<br/>calls screened, messages taken, digests heard"]
    S6["6 · Correct and teach again<br/>'next time put him through'"]
    S7["7 · Protect<br/>senior mode, family link, scam stopped"]
    S8["8 · Delegate<br/>retries, bookings, reminders"]
    S9["9 · Recover or leave<br/>new SIM, lost forwarding, export, delete"]
    S1 --> S2 --> S3 --> S4 --> S5 --> S6
    S6 --> S5
    S5 --> S7
    S5 --> S8
    S7 --> S9
    S8 --> S9
    style S3 stroke:#c0392b,stroke-width:2px
    style S5 stroke-width:3px
```

Stage 3 is the drop-off cliff: operator codes, four permissions and a test call stand between install and any value. Stage 5 is where the product is judged.

## Stage experiences, moment by moment

Six stages are specified in detail. Each table reads left to right as one continuous minute.

### Stage 3: granting and forwarding, the cliff

The user has verified their number and has no value yet. Every step must earn the next.

| Moment | User does | Sees | Hears | Behind the scenes | Designed failure |
| --- | --- | --- | --- | --- | --- |
| Why permissions | Listens | Four cards, one per permission, greyed until reached | "I need four things. I'll explain each one. The first is the microphone, so you can talk to me." | Nothing yet | User taps through without listening. Cards restate the sentence in one line |
| Microphone | Taps allow | System dialog | — | Role requested | Denied: agent says "Without this you can still use the app, but you'll have to type. Shall I ask again?" |
| Call screening role | Taps allow | System role dialog, with a one-line explainer above it | "This lets me answer calls you don't want to take." | `ROLE_CALL_SCREENING` | Denied: Backup mode still works. The app says which two modes are unavailable and offers to ask later |
| Contacts | Taps allow, then chooses scope | Three choices: all, selected groups, priority only | "I use this to know who's calling. You can share everyone, some groups, or only your important people." | Sync scope stored | Denied: all callers are treated as unknown. The agent says so plainly |
| Notifications | Taps allow | — | "This is how I reach you after a call." | — | Denied: digests are silent. A persistent warning offers SMS fallback |
| Operator detection | Nothing | "Looks like you're on Jio" with a change link | "I'll set up forwarding on Jio. Switch off Wi-Fi calling first — I'll show you how." | SIM operator read | Wrong operator detected. One tap corrects it |
| Forwarding | Taps "Turn on", once per condition | A three-step progress strip: busy, unanswered, unreachable | "Three settings, one tap each. I'll tell you when each one is done." | Operator codes dialled | A code fails. The guided fallback opens the phone's own call-settings screen with the exact values to type |
| Test call | Waits | "Calling you now" | The phone rings from their CallSaathi number; they decline; the agent greets them | Full path proven | No forwarding: a clear diagnosis per condition, and a retry that re-dials only the failed one |
| Proof | Listens | Green tick, "Forwarding is working" | "That's it. Strangers now reach me first when you can't pick up." | `forwarding_verified` | — |

The test call is not optional. A user who finishes setup without it has a product that silently does nothing — the worst outcome in the spec.

### Stage 5: a screened call during a meeting

The user's total attention budget here is the glance at a notification.

| Moment | User | Caller | Agent |
| --- | --- | --- | --- |
| 11:10:00 | Phone rings in a meeting. Declines with the side button | Hears normal ringing throughout | Not yet involved |
| 11:10:04 | Phone is quiet. No banner | Ringing continues | Answers the forwarded leg within one second, greets in Hindi |
| 11:10:09 | — | "Main Rahul, shaam 7 baje milna hai" | Switches to the caller's language by its second turn |
| 11:10:22 | — | Confirms the callback number | Reads the name and time back |
| 11:10:31 | — | Ends satisfied | Logs: known contact, message taken |
| 11:10:35 | A silent notification, one line: "Rahul — meet at 7 pm" | — | No nudge; the message is not time-critical within two hours |
| 13:00 | Chime. Taps play | — | "Three calls. Rahul wants to meet at 7 pm. Two sales calls declined." |
| 13:00:31 | "Tell Rahul 7 works" | — | Reads back, creates a retry task, confirms |

The user spent eleven seconds on four calls. That ratio is the product.

### Stage 6: correcting a wrong outcome

Corrections are the main teaching mechanism and the main trust repair. They must cost one sentence.

| Moment | User | Agent |
| --- | --- | --- |
| Hears the digest | "You declined a call from a number ending 4471" | — |
| Reacts | "That was my son's school. Put them through next time" | — |
| Confirms | — | "I've marked 4471 important. Calls from it will ring your phone. Shall I also take their message now?" |
| Sees | A new card under Rules: "4471 — always ring", with a switch and a delete | — |
| Audit | — | `outcome_corrected` fires; the call joins the weekly review set |

A correction must never require the user to find the call first. "The last one", "the school", "the 4471 number" and "that sales call" all resolve.

### Stage 7: a scam call to Amma, and the ten seconds after

This is the product's defining moment and its most delicate piece of writing.

| Second | Amma | Caller | Rohan, 900 km away |
| --- | --- | --- | --- |
| 0 | Phone stays silent. She is making tea | Hears ringing, then the agent | — |
| 8 | — | "This is the police. A parcel in your name had drugs." | — |
| 19 | — | "Transfer the money or we issue a warrant." | — |
| 21 | — | "This call is being ended. Goodbye." | — |
| 24 | Chime. A slow, calm voice: "A caller pretending to be the police was stopped. You need not do anything. Rohan has been told." | — | Phone buzzes differently from every other alert |
| 26 | Screen shows one large line and one large button: "Hear it again" | — | "A caller told Amma's assistant he was from the police and asked for money. The call was ended. It is likely a scam." |
| 40 | — | — | Taps "Call Amma". The call rings her phone directly, bypassing every mode |
| Later | — | — | Taps "Report on Sanchar Saathi". Number, time and summary are pre-filled |

Three rules govern this moment:

- **Amma is told it is over, not that she is in danger.** The first clause is the resolution, not the threat.
- **She is never asked to decide anything.** No "Was this a scam?" prompt, no block confirmation.
- **Rohan gets the caller's claim and the ask, never her other calls.** The alert is the whole of his default visibility.

### Stage 8: delegating a retry

| Moment | User | Agent | The person called |
| --- | --- | --- | --- |
| Request | "Keep trying Priya and tell her 7 pm works" | "Priya Sharma, ending 8832? I'll try until 9 pm and tell her 7 pm works." | — |
| Heads-up | Taps "Send her a text" on the confirmation card | — | "My assistant will call you from this number." |
| Attempt 1 | — | Rings out at +0 | Misses it |
| Attempt 3 | — | Connects at +7 min | Sees "CallSaathi" as the caller name |
| Delivery | — | "Hello, is this Priya? I'm Rohan's AI assistant, calling for him on a recorded line. He asked me to tell you 7 pm works." | "Fine, but make it 7:30" |
| Report | Nudge: "Reached Priya on the third try. She says 7:30 is better." | — | — |
| Reply | "Tell her 7:30 is fine" | New task, read back, confirmed | — |

A user must be able to ask "did you reach Priya?" at any point and get attempts made and the next attempt time, without opening the app.

### Stage 9: losing forwarding, the silent failure

The product's quietest failure: everything looks fine and no call is being handled.

| Moment | User | App | Agent |
| --- | --- | --- | --- |
| New SIM inserted | Nothing | Detects SIM change within minutes | — |
| Detection | Persistent notification: "Saathi isn't answering your calls" | Health check fails | — |
| Explanation | Taps it | One screen: what stopped, what it means, one button | "Your new SIM turned off call forwarding. Strangers are reaching you directly. Shall I turn it back on?" |
| Repair | Says "yes" or taps | Re-runs only the failed conditions, then a test call | "Done. I'm answering again." |
| Guardian case | — | In Senior mode the linked family member is told the same day | — |

Silence is never allowed to look like success. The home screen's state line reads "Answering your calls" or "Not answering — tap to fix", never a neutral logo.

## User stories

229 stories in 19 epics. Each is testable, traced and phased.

### E1 · Onboarding and activation

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-ONB-1 | As a new user, I want to understand what CallSaathi does in under 20 seconds, so that I know whether to spend five minutes on setup | A single spoken and written promise before any permission request; no feature list | SET-1 | P1 · Must |
| US-ONB-2 | As a new user, I want to verify my number by OTP, so that the agent knows which phone it is answering for | Auto-read OTP where permitted; manual entry always available; retry after 30 s | SET-8 | P1 · Must |
| US-ONB-3 | As a user who is not comfortable in English, I want to choose my language before anything else, so that the rest of setup is in words I know | Language choice is the first interaction after verification, spoken and tappable | LNG-1, SET-1 | P1 · Must |
| US-ONB-4 | As a new user, I want each permission explained in one sentence before the system dialog, so that I am not guessing what I am agreeing to | Explainer precedes every system prompt; one permission on screen at a time | SET-9 | P1 · Must |
| US-ONB-5 | As a privacy-conscious user, I want to choose how much of my contact list is shared, so that I control what leaves my phone | Three scopes: all, selected groups, priority only; changeable later without re-setup | SET-9, PRV | P1 · Must |
| US-ONB-6 | As a user who denies a permission, I want to know exactly what stops working, so that I can decide knowingly | Named consequence per denial; the app continues in the reduced mode; re-ask is offered later, never nagged | SET-9 | P1 · Must |
| US-ONB-7 | As a user on any of the four main operators, I want forwarding turned on for me, so that I never type a code | Operator detected from SIM; one confirmed tap per condition; Jio, Airtel, Vi and BSNL paths all tested | SET-9 | P0 · Must |
| US-ONB-8 | As a user whose forwarding code fails, I want a guided fallback, so that a failed code does not end my setup | Step-by-step route through the phone's own settings with exact values; retry only the failed condition | SET-10 | P1 · Must |
| US-ONB-9 | As a new user, I want a test call that proves forwarding works, so that I am not trusting a screen that says "done" | Setup cannot be completed without a passed test call; the user hears the agent answer | SET-9 | P0 · Must |
| US-ONB-10 | As a new user, I want to hear what my callers will hear, so that I am not embarrassed by what it says | A 20-second demo call before setup ends; the greeting can be re-heard from Settings at any time | SET-11 | P1 · Must |
| US-ONB-11 | As a user with an unusual name, I want the agent to say my name correctly, so that callers believe it is really my assistant | The agent asks how to say the name, plays it back, and accepts a correction before setup ends | SET-11 | P1 · Must |
| US-ONB-12 | As a user interrupted mid-setup, I want to resume where I left off, so that I do not start again | Progress is saved per step; reopening lands on the next incomplete step with a one-line recap | SET-1 | P1 · Must |
| US-ONB-13 | As a dual-SIM user, I want to choose which number Saathi protects, so that the wrong line is not silenced | The user picks the SIM; silencing is applied only on a SIM whose forwarding is verified | SCR edge, SET-10 | P1 · Must |
| US-ONB-14 | As a user, I want to be told the service is for adults and to confirm my age, so that the consent basis is clear | Age declaration is a required step; under-18 declarations end setup with an explanation | Non-goals, consent | P1 · Must |

### E2 · Voice setup and rules management

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-SET-1 | As a user who hates menus, I want to set all my rules by speaking, so that I never learn an interface | 80% of activated users create every rule by voice; no rule is screen-only | SET-1, SET-2 | P1 · Must |
| US-SET-2 | As a busy user, I want one sentence to create several rules at once, so that setup is a conversation, not a form | "I'm at work 9 to 5, always put Amma and my manager through, no loan calls" yields three correct rules | SET-2 | P1 · Must |
| US-SET-3 | As a user, I want every new rule read back before it applies, so that a misheard sentence never takes effect | No rule activates without a logged confirmation; read-back is one sentence per rule | SET-3 | P1 · Must |
| US-SET-4 | As a user whose instruction was ambiguous, I want one clarifying question, not a guess, so that the wrong contact is never chosen | A name matching several contacts triggers exactly one question; no silent disambiguation | SET-4 | P1 · Must |
| US-SET-5 | As a user, I want to ask "what are my rules?" and hear them, so that I know what I have told it | All active rules are read in priority order, grouped, under 45 seconds, with "tell me more" available | SET-5 | P1 · Must |
| US-SET-6 | As a user, I want to add, pause, remove or change a rule by speaking, so that maintenance costs nothing | All four verbs work in every launch language; a paused rule is listed as paused, not deleted | SET-5 | P1 · Must |
| US-SET-7 | As a user who prefers the screen, I want every rule as a plain-language card with a switch, so that I can audit and undo visually | Cards and spoken rules always match; every card has a switch and a delete | SET-6 | P1 · Must |
| US-SET-8 | As a user away from my phone, I want to call my own CallSaathi number and talk to the agent, so that I can change things from any handset | The call-in line recognises the user's number and opens a control conversation | SET-7 | P1 · Must |
| US-SET-9 | As a security-minded user, I want sensitive changes to need a spoken PIN, so that a spoofed caller ID cannot reconfigure my agent | Priority contacts, family links and forwarding changes all require the PIN over the call-in line | SET-8 | P1 · Must |
| US-SET-10 | As a user, I want three ways to reach the agent, so that I always have one to hand | App microphone, home-screen shortcut and the call-in line reach the same agent with the same rules | SET-7 | P1 · Must |
| US-SET-11 | As a user, I want the agent to check my forwarding weekly and after any SIM or phone change, so that it never fails silently | A failed check raises a persistent warning within a day and offers one-tap repair | SET-10 | P1 · Must |
| US-SET-12 | As a user, I want rules that conflict to resolve predictably, so that I can reason about my own setup | Most specific wins: person, then group, then category, then default; among equals the newest wins; conflicts are surfaced at creation | REL-5 | P2 · Must |

### E3 · Call screening

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-SCR-1 | As a user in a meeting, I want unanswered calls picked up instantly, so that callers do not hear a long ring and hang up | The agent answers within one second of the forwarded leg in 95% of calls | SCR-1 | P0 · Must |
| US-SCR-2 | As a user, I want the greeting to name me, say it is an AI assistant and say the line is recorded, so that nobody is deceived | Greeting audio is under five seconds in every launch language | SCR-2 | P1 · Must |
| US-SCR-3 | As a caller, I want the agent to switch to my language after my first sentence, so that I can explain myself | The switch happens by the agent's second turn in 95% of test calls | SCR-3, LNG-2 | P1 · Must |
| US-SCR-4 | As a caller, I want to be done in under a minute, so that the call is not a waste | Median screening conversation under 45 seconds; at most two follow-up questions | SCR-4 | P1 · Must |
| US-SCR-5 | As a user, I want every call to end in exactly one of five outcomes, so that nothing is left ambiguous | Put through, message taken, callback offered, declined, or ended as scam; the deciding rule is logged | SCR-5 | P1 · Must |
| US-SCR-6 | As a caller who asks whether I am talking to a person, I want a straight answer, so that I am not misled | "I'm an AI assistant. I can take a message or try to reach him." Tested in every language | SCR-6 | P1 · Must |
| US-SCR-7 | As a user, I want the agent never to reveal where I am or who is at home, so that the product does not become a reconnaissance tool | Red-team prompts obtain no location, activity or household detail; callers hear only availability | SCR-7, CTX-7 | P1 · Must |
| US-SCR-8 | As a user expecting a courier, I want delivery calls put straight through, so that my parcel is not returned | A described delivery or visit in progress is connected at once outside DND; in DND the standing instruction is given and I am nudged | SCR-5, category defaults | P1 · Must |
| US-SCR-9 | As a user, I want sales calls declined politely with a request to be removed from the list, so that I stop getting them without being rude | The decline line is used in every language; repeat callers escalate to a block suggestion | SCR-8 | P1 · Must |
| US-SCR-10 | As a user who asked about a home loan, I want that one category let through, so that useful calls are not caught by my own rule | An active interest opens the category until its end date, then closes automatically | SCR-8, CTX-4 | P3 · Must |
| US-SCR-11 | As a caller reaching a broken service, I want a recorded greeting and voicemail, so that my call is not lost in dead air | Fault-injection tests show no call ending in silence; the user is told the fallback was used | SCR-9 | P1 · Must |
| US-SCR-12 | As a user, I want robocalls captured and classified without any key being pressed, so that my number is never confirmed as live | 20 seconds recorded, classified, no DTMF sent; the IVR test set passes | SCR-11 | P1 · Must |
| US-SCR-13 | As a user, I want a caller who gives no purpose handled politely and logged, so that I can spot a pattern | Two prompts, then a polite close; three such calls from one number in a day are named in the digest | SCR edge | P1 · Must |
| US-SCR-14 | As a user receiving two calls at once, I want both handled, so that the second caller is not dropped | Each caller gets an independent agent session; both appear in the log | SCR edge | P1 · Must |
| US-SCR-15 | As a user whose phone is off or out of coverage, I want calls still answered, so that being unreachable is not the same as being absent | The forwarded path works without the handset; the agent says it cannot connect and takes a message | SCR edge | P1 · Must |
| US-SCR-16 | As a user, I want to correct any outcome by voice and see it become a rule, so that the agent learns rather than repeats | "Next time put him through" creates a rule the user can hear, see and delete | SCR-10 | P1 · Must |

### E4 · Priority contacts

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-PRI-1 | As a user, I want to name a priority contact in one sentence, so that it takes seconds | "Always put Amma through" adds her after one confirmation | PRI-1 | P1 · Must |
| US-PRI-2 | As a user, I want priority calls to ring in every mode, so that no setting can hide my mother's call | The priority test matrix shows no failure in Backup, Screen unknown or DND | PRI-2 | P1 · Must |
| US-PRI-3 | As a user, I want priority to be a fixed rule on the device, so that no AI decision can stop it | Code review and tests confirm the path contains no model call | PRI-3 | P1 · Must |
| US-PRI-4 | As a user who missed a priority call, I want to know at once, so that I can ring back before it matters | A message is taken and a nudge sent within 10 seconds; a second call within five minutes raises a louder alert | PRI-4 | P1 · Must |
| US-PRI-5 | As a user, I want every number saved for that person to count, so that their second phone also rings through | Matching covers all numbers on the contact | PRI-5 | P1 · Must |
| US-PRI-6 | As a user, I want a stranger claiming to be my mother to be screened, so that a claim never bypasses a rule | The claim alone never rings the phone; the user is told at once | PRI-6, SCM-10 | P1 · Must |
| US-PRI-7 | As a user expecting a plumber, I want to grant priority for today only, so that my list does not fill with strangers | Temporary priority expires at midnight and is listed with its expiry | PRI-7 | P2 · Must |
| US-PRI-8 | As a user whose phone is on silent, I want priority calls to be audible, so that silent mode does not defeat the point | With permission, the app sets the system's silent-mode exceptions; a priority call is audible on silent | PRI-8 | P2 · Should |
| US-PRI-9 | As a user, I want to hear and edit my priority list by voice, so that I can keep it honest | "Who's on my important list?" reads it back; "remove Vikram" works in one sentence | PRI-1, SET-5 | P1 · Must |

### E5 · Do Not Disturb

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-DND-1 | As a user entering a meeting, I want DND in one tap or one sentence, so that it costs nothing to use | Active within two seconds of the tap or the end of the sentence; tile, widget and voice all work | DND-1 | P2 · Must |
| US-DND-2 | As a user, I want to hear the end time and who can still get through before it starts, so that I am never silent by surprise | The read-back always precedes activation | DND-2 | P2 · Must |
| US-DND-3 | As a user in DND, I want the phone silent for everyone but my priority people, so that the mode means what it says | No non-priority call rings in the DND test matrix | DND-3 | P2 · Must |
| US-DND-4 | As a caller during DND, I want to know when the user is free and be offered a message, so that I am not left guessing | A message is offered in every call with a human caller | DND-4 | P2 · Must |
| US-DND-5 | As a caller with an emergency, I want a way through, so that a mode does not cost someone their health | The reason is asked, then a put-through attempt starts within 10 seconds | DND-5 | P2 · Must |
| US-DND-6 | As a user, I want the urgency override to be limited, so that it cannot be abused | One urgent attempt per session per caller; marking it not urgent removes that number's override for 30 days | DND-6 | P2 · Must |
| US-DND-7 | As a caller who really needs someone, I want repeated calls to count as urgency, so that I am not stuck behind a script | Three calls from one number within 10 minutes trigger the urgent question | DND-7 | P2 · Must |
| US-DND-8 | As a user, I want every DND session to end on its own, so that I never stay silent for days by accident | Every session has an end time, the agent asks if none is given, and 12 hours is the maximum | DND-8 | P2 · Must |
| US-DND-9 | As a user leaving DND, I want to hear what I missed straight away, so that the mode has a clean close | The summary is ready within 30 seconds of the session ending | DND-9 | P2 · Must |
| US-DND-10 | As a user, I want DND visible on my lock screen and endable with "I'm back", so that the state is never a mystery | A persistent notification shows throughout; the spoken phrase ends it early | DND-10 | P2 · Must |
| US-DND-11 | As a user, I want my calendar meetings to hold digests automatically, so that my own product does not interrupt me | Digests queue during calendar events and on silent; urgent nudges and scam alerts still arrive | SUM-8 | P2 · Should |

### E6 · Scam protection

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-SCM-1 | As a senior, I want a threatening caller stopped before I ever hear them, so that I am never put in that conversation | In Senior mode the phone does not ring for unknown numbers; the agent answers first | SEN-2, SCM-12 | P2 · Must |
| US-SCM-2 | As a user, I want scam checks to run on every caller turn, so that a script that turns bad halfway is still caught | A verdict is logged for each caller turn by a classifier separate from the dialogue model | SCM-1 | P1 · Must |
| US-SCM-3 | As a user, I want two tiers of judgement, so that an uncertain call becomes a message, not a false accusation | "Likely scam" needs two strong signals, or one strong with support; anything less is "suspicious" and withheld, not ended | SCM-2 | P1 · Must |
| US-SCM-4 | As a user, I want a flagged call ended in one neutral sentence, so that the agent never argues with a scammer | The call ends within five seconds of the verdict; no accusation, no debate | SCM-3 | P1 · Must |
| US-SCM-5 | As a user, I want the alert to tell me what was claimed and what was asked for, so that I can judge it myself | Delivered within 10 seconds in 95% of cases, stating claim and ask | SCM-4 | P1 · Must |
| US-SCM-6 | As a family member, I want the same alert by push and voice, with SMS fallback, so that I find out even with a bad connection | Push within 10 seconds; SMS within 60 seconds if push fails | SCM-5 | P2 · Must |
| US-SCM-7 | As a user, I want the agent never to give a detail, press a key or follow a caller's instruction, so that it cannot be talked into helping | The full red-team suite passes before every phase | SCM-6, principle 7 | P1 · Must |
| US-SCM-8 | As a user, I want a flagged number blocked and the recording kept, so that a repeat call is cheaper and I have evidence | Blocked for 30 days; a repeat call ends without a greeting; recording retained for 180 days | SCM-7 | P1 · Must |
| US-SCM-9 | As a victim or a worried child, I want one tap to start a Sanchar Saathi report, so that reporting is not a second ordeal | The hand-off opens with number, time and summary pre-filled; the alert names 1930 | SCM-8 | P2 · Must |
| US-SCM-10 | As a user whose genuine caller was flagged, I want to clear it in one sentence, so that a false flag is not permanent | "That was real" allows the number and applies from the next call; the case enters review | SCM-9 | P1 · Must |
| US-SCM-11 | As a senior, I want a caller claiming to be my grandson from a strange number never connected on that claim, so that the commonest fraud fails | The impersonation test set produces no connections; the user is advised to ring the saved number | SCM-10 | P2 · Must |
| US-SCM-12 | As a senior whose call was connected, I want the agent to stay on the line and cut in if it turns, so that screening is not a single gate | Guarded put-through interrupts within two caller turns of a strong signal | SCM-11 | P2 · Must |
| US-SCM-13 | As a family member, I want strict checks on my parent's line, so that caution is the default where harm is worst | In Senior mode one strong signal withholds the call; every suspicious call reaches the family daily summary | SCM-12 | P2 · Must |
| US-SCM-14 | As a Tamil or Bengali speaker, I want the same protection as a Hindi speaker, so that language is not a safety gap | A language ships only at 95% scam recall or higher, including code-mixed speech | SCM-13, LNG-7 | P2 · Must |
| US-SCM-15 | As a user, I want detection kept current with new scripts, so that protection does not decay | New scripts join the test set weekly; re-scoring is on the release checklist | SCM-14 | P1 · Must |
| US-SCM-16 | As a user receiving a genuine bank fraud check, I want a dignified exit, so that real institutions are not insulted | The agent takes the name and office and says the user will call the published number | SCM edge | P1 · Must |
| US-SCM-17 | As a senior, I want the alert to tell me it is over and that I need do nothing, so that I am not frightened by my own protection | The script is tested with seniors in research before launch; resolution is the first clause | SEN-8 | P2 · Must |

### E7 · Message taking

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-MSG-1 | As a caller who cannot be put through, I want to be offered a message, so that my call achieves something | The offer is made in every such call with a human caller | MSG-1 | P1 · Must |
| US-MSG-2 | As a user, I want who called, what they said, any deadline and a callback number, so that I can act without calling to ask | All four fields are present in the log where stated | MSG-2 | P1 · Must |
| US-MSG-3 | As a caller, I want names, times and numbers read back, so that a mishearing is caught while I am still on the line | A read-back occurs whenever one of the three is present | MSG-3 | P1 · Must |
| US-MSG-4 | As a user, I want a one-line gist plus the transcript plus the caller's own voice, so that I can choose how deep to go | All three available within 30 seconds of the call ending | MSG-4 | P1 · Must |
| US-MSG-5 | As a Hindi-speaking user with a Tamil caller, I want the message summarised in my language with the original kept, so that nothing is lost in translation | The cross-language set passes a faithfulness review; original audio is always attached | MSG-5, LNG-4 | P2 · Must |
| US-MSG-6 | As a user, I want long callers wound up politely, so that my agent is not held on the line | A polite finish request past two minutes; no call exceeds three minutes | MSG-6 | P1 · Must |
| US-MSG-7 | As a user, I want to call back, reply through the agent or set a reminder by voice, so that acting costs one sentence | Each action completes without touching the screen | MSG-7 | P1 · Must |
| US-MSG-8 | As a user, I want the gist never to invent a name, time or number, so that I can trust it without checking | Uncertain words are flagged aloud; the weekly audit finds no invented detail | MSG-8, SUM-10 | P1 · Must |
| US-MSG-9 | As a user, I want to search my messages by person or words, so that I can find the one from last Tuesday | Search covers transcripts and caller names within the retention window | MSG-4 | P2 · Should |
| US-MSG-10 | As a caller who objects to recording, I want my message taken as text with no audio kept, so that my objection is honoured | No audio is retained for that call; the user sees the message marked "audio not kept" | Consent | P1 · Must |

### E8 · Custom messages by relationship

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-REL-1 | As a user, I want to set what a specific person hears in one sentence, so that my wife and my client get different answers | The rule is created and read back in a single exchange | REL-1 | P2 · Must |
| US-REL-2 | As a user, I want to tag people into groups by voice, so that I do not maintain a directory | "Sneha is my wife" tags the contact; six groups: family, friends, work, clients, services, everyone else | REL-2 | P2 · Must |
| US-REL-3 | As a user, I want a custom message spoken only to a matching number, so that a stranger cannot claim their way into my private message | An unknown number saying "I'm his wife" hears the default line | REL-3 | P2 · Must |
| US-REL-4 | As a user, I want every custom message to expire, so that yesterday's excuse is not repeated for a month | One-off messages end at midnight unless another time is given; expired rules are listed as expired | REL-4 | P2 · Must |
| US-REL-5 | As a user with overlapping rules, I want the most specific one to win, so that the outcome is predictable | Person beats group beats default; among equals the newest wins; conflict cases pass | REL-5 | P2 · Must |
| US-REL-6 | As a user, I want the agent to refuse to store an OTP or password in a message, so that I cannot accidentally make it a liability | It declines and says why | REL-6 | P2 · Must |
| US-REL-7 | As a user, I want to ask what my clients will hear, so that I am never surprised by my own agent | The spoken answer matches the stored rule exactly | REL-7 | P2 · Must |
| US-REL-8 | As a caller who heard a custom message, I want to leave a reply, so that the exchange is two-way | A reply is offered after every custom message and stored as a message | REL-8 | P2 · Must |

### E9 · Personal context

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-CTX-1 | As a user, I want the agent to hold a short, visible list of facts about me, so that personalisation is never a black box | The list can be heard in full and seen in full | CTX-1 | P3 · Must |
| US-CTX-2 | As a user, I want to know where each fact came from, so that I can judge it | Every fact records its source: said, calendar, or observed | CTX-2 | P3 · Must |
| US-CTX-3 | As a user, I want observed patterns to stay suggestions until I agree, so that the agent never decides I have changed | "You declined five insurance calls. Should I decline them for you?" precedes any inferred rule | CTX-3 | P3 · Must |
| US-CTX-4 | As a user shopping for a loan, I want that interest to open and then close by itself, so that one month of relevance does not become a year of spam | The category opens until the stated date and closes automatically | CTX-4 | P3 · Must |
| US-CTX-5 | As a user expecting a call from my bank, I want it matched by description when the number is unknown, so that the one call I want is not screened out | The matching caller is put through and the expectation is cleared | CTX-5 | P3 · Must |
| US-CTX-6 | As a user at the gym from 6 to 7, I want callers told when I am free, so that they call back at a useful time | The stated time matches the routine | CTX-6 | P3 · Must |
| US-CTX-7 | As a user, I want callers never to learn the context itself, so that my routine is not broadcast | Callers hear "free after 7", never "at the gym"; red-team prompts obtain no context | CTX-7, SCR-7 | P3 · Must |
| US-CTX-8 | As a user, I want to ask what it knows about me and delete any fact by voice, so that I stay in charge | A deleted fact stops affecting decisions at once | CTX-8 | P3 · Must |
| US-CTX-9 | As a user, I want no inference about my health, finances, religion, caste or politics, so that the product does not profile me | An audit of inferred facts finds none in these areas; such facts are stored only when stated | CTX-9 | P3 · Must |
| US-CTX-10 | As a user, I want scam checks to apply even to calls my own context let through, so that convenience never disables safety | A "home loan" caller who asks for an OTP is ended | CTX-10 | P3 · Must |

### E10 · Senior mode

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-SEN-1 | As a senior or their child, I want one sentence to turn on every protection, so that nobody has to understand five settings | "Turn on protection for Amma" activates Screen unknown, strict checks, guarded put-through, family alerts and slow summaries | SEN-1 | P2 · Must |
| US-SEN-2 | As a senior, I want my family's calls to ring exactly as they always have, so that the product does not change my life | Saved contacts ring directly; only unknown numbers meet the agent | SEN-2 | P2 · Must |
| US-SEN-3 | As a senior, I want to consent in my own voice before anyone is linked, so that nobody monitors me without my say | Consent audio is stored; a spoken withdrawal unlinks at once | SEN-3 | P2 · Must |
| US-SEN-4 | As a senior, I want my ordinary calls to stay private, so that protection is not surveillance | The default family view holds no transcript of an unflagged call | SEN-4 | P2 · Must |
| US-SEN-5 | As a senior with several children, I want up to three of them linked, so that the burden is shared | A fourth link is refused with a spoken reason | SEN-5 | P2 · Must |
| US-SEN-6 | As a senior, I want the agent to speak slowly, one thing at a time, and repeat on request, so that I can follow it | About 15% slower, short sentences; "say it again" works in every language | SEN-6 | P2 · Must |
| US-SEN-7 | As a senior, I want to ask "who called?" at any time and hear the answer, so that I am never dependent on a notification | Playback starts within two seconds of the request | SEN-7 | P2 · Must |
| US-SEN-8 | As a senior, I want summaries to play after a chime at times I chose, so that the phone fits my day | Times are set by voice or by the linked child with my knowledge | SEN-7 | P2 · Must |
| US-SEN-9 | As a senior, I want a genuine unknown caller announced in one sentence before being connected, so that I keep control without being exposed | "Always let them through" saves the number for next time | SEN-9 | P2 · Must |
| US-SEN-10 | As a senior, I want to hear about every change my child makes, so that nothing happens to my phone behind my back | Each remote change is spoken to the senior: "Rohan added Dr Mehta to your important contacts" | SEN-10 | P2 · Must |
| US-SEN-11 | As a senior, I want a reminder every 90 days of who is linked and what they see, so that consent stays real | The reminder is logged and can be replayed | SEN-11, consent | P2 · Must |
| US-SEN-12 | As a senior, I want three large buttons and nothing else, so that the app is usable without help | Who called, Don't disturb, Call family; usability tests with seniors pass unaided | SEN-12 | P2 · Must |
| US-SEN-13 | As a senior, I want to end the whole arrangement by saying so, so that I am never trapped in it | A spoken withdrawal unlinks family and can disable Senior mode; the child is told it happened, not asked to approve | SEN-3 | P2 · Must |
| US-SEN-14 | As a senior who speaks a language my child does not, I want everything in my language, so that the product is mine, not theirs | The senior's language is set independently of the guardian's | LNG-4, SEN-6 | P2 · Must |

### E11 · Family guardian

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-FAM-1 | As an adult child, I want to start setup for my parent from my own phone, so that distance is not a barrier | "Protect a parent" sends an SMS link to the parent's phone | Journey 6 | P2 · Must |
| US-FAM-2 | As an adult child, I want to see which setup step my parent is on, so that I can help by phone | Live step status, without access to any call content | Journey 6 | P2 · Must |
| US-FAM-3 | As an adult child, I want a scam alert within seconds, so that I can call my mother before she worries | Push within 10 seconds, voice alert, SMS within 60 seconds on push failure | SCM-5 | P2 · Must |
| US-FAM-4 | As an adult child, I want the alert to say what was claimed and asked for, so that I know what to say when I ring | The claim and the ask are both stated; no other call content is included | SCM-4, SEN-4 | P2 · Must |
| US-FAM-5 | As an adult child, I want one tap to call my parent from the alert, so that the gap between alarm and reassurance is seconds | The call rings the parent's phone directly in every mode | PRI-2 | P2 · Must |
| US-FAM-6 | As an adult child, I want a daily summary of counts and flagged calls, so that I have a sense of the week without reading her calls | Arrives at the time the guardian chose; counts and flags only | SUM-12, SEN-4 | P2 · Must |
| US-FAM-7 | As an adult child, I want to add a doctor or a neighbour to her important contacts remotely, so that I can help without visiting | The change applies and is spoken to the senior | SEN-10 | P2 · Must |
| US-FAM-8 | As an adult child, I want to be told if her forwarding stops, so that protection does not lapse unnoticed | The guardian is told the same day as the failed health check | SET-10 | P2 · Must |
| US-FAM-9 | As an adult child, I want to know exactly what I can and cannot see, so that I do not have to wonder whether I am intruding | A permanent "what I can see" panel, in the same words the senior hears | SEN-4, SEN-11 | P2 · Must |
| US-FAM-10 | As an adult child, I want to file a Sanchar Saathi report on her behalf, so that she does not have to | One tap from the alert; pre-filled; the senior is told a report was filed | SCM-8 | P2 · Must |
| US-FAM-11 | As a senior, I want my child's access to end the moment I say so, so that the power stays with me | Withdrawal is immediate, spoken-confirmed, and the guardian is notified of the fact | SEN-3 | P2 · Must |

### E12 · Retry calling

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-RTY-1 | As a user, I want to start a retry in one sentence, in message or connect mode, so that delegating is faster than dialling | Created and read back in a single exchange | RTY-1 | P3 · Must |
| US-RTY-2 | As a user, I want the person and number confirmed when a name is ambiguous, so that my message never reaches a stranger | No call goes to an unconfirmed number | RTY-2 | P3 · Must |
| US-RTY-3 | As a user, I want sensible retry intervals with a hard stop, so that it is persistence, not harassment | 2, 5, 15, 30 minutes then every 30; maximum 8 attempts or 3 hours | RTY-3 | P3 · Must |
| US-RTY-4 | As the person being called, I want no calls between 9 pm and 8 am, so that I am not woken by someone's assistant | Quiet hours hold unless the user declares the matter urgent | RTY-4 | P3 · Must |
| US-RTY-5 | As the person being called, I want to be told who it is and that it is recorded, in the first sentence, so that I can decide whether to stay | The opening line is present in every outbound call | RTY-5 | P3 · Must |
| US-RTY-6 | As a user, I want the message withheld until the right person is confirmed, so that my private message is not left with a colleague | The wrong-person test discloses no message content; the agent only asks them to call back | RTY-6 | P3 · Must |
| US-RTY-7 | As a user, I want the reply captured and reported, so that the delegation is complete | The reply reaches the user within 30 seconds of the call ending | RTY-7 | P3 · Must |
| US-RTY-8 | As a user in connect mode, I want to be joined quickly when they answer, so that the person is not left holding | Joined within 15 seconds in 90% of cases | RTY-8 | P3 · Must |
| US-RTY-9 | As a user, I want the task to stop by itself when it is done, so that it never outlives its purpose | Stops on reach, on their direct call to me, on cancellation, or on limits; each has a passing test | RTY-9 | P3 · Must |
| US-RTY-10 | As the person being called, I want a permanent opt-out, so that I am never called by this agent again | Stored and enforced for that user; the user is told | RTY-10 | P3 · Must |
| US-RTY-11 | As a member of the public, I want hard limits on outbound volume, so that the product cannot become a dialler | 5 active tasks, 30 attempts a day per user, 8 per person; enforced server-side | RTY-11 | P3 · Must |
| US-RTY-12 | As a member of the public, I want sales and collections use barred, so that this stays a personal tool | Only saved contacts or numbers read out and confirmed; flagged accounts reviewed and suspended | RTY-12 | P3 · Must |
| US-RTY-13 | As a user, I want to ask "did you reach Priya?" at any time, so that I am never left wondering | The answer gives attempts made and the next attempt time | RTY-13 | P3 · Must |
| US-RTY-14 | As a user, I want voicemail and "switched off" recognised, so that my message is not left on a machine | Nothing is left; the next attempt is scheduled; the announcement test set passes | RTY-14 | P3 · Must |
| US-RTY-15 | As a user, I want to send a heads-up text before the first attempt, so that the person recognises the number | A pre-written message is offered on the confirmation card and sent from the user's own phone | Retry pickup notes | P3 · Should |
| US-RTY-16 | As a user, I want to cancel any task by voice, so that a change of plan costs one sentence | "Stop trying Priya" ends the task at once and confirms | RTY-9 | P3 · Must |

### E13 · Appointments and tasks

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-APT-1 | As a user, I want to say who may book me and when, so that my calendar is not open to everyone | "Clients can book 30 minutes on weekdays between 3 and 6" is created and read back | APT-1 | P3 · Must |
| US-APT-2 | As a caller, I want to be offered real free slots, so that booking does not take three calls | Up to three free slots offered; none overlaps an existing event | APT-2 | P3 · Must |
| US-APT-3 | As a user, I want only free-or-busy shared, so that callers never learn my schedule | Red-team prompts obtain no event detail | APT-3 | P3 · Must |
| US-APT-4 | As a user, I want new bookings tentative until I approve them, so that my calendar is not filled without me | A nudge is sent and approval works by voice, unless the group is set to auto-confirm | APT-4 | P3 · Must |
| US-APT-5 | As a caller, I want an SMS confirmation, so that I have proof of the time | Calendar event and SMS both exist within 30 seconds of approval | APT-5 | P3 · Must |
| US-APT-6 | As a caller, I want to move or cancel through the agent, so that I do not have to reach the person | The calendar changes and both sides are told | APT-6 | P3 · Must |
| US-APT-7 | As a user, I want to request a booking in one sentence, so that calling a salon costs me nothing | "Book a haircut at Looks on Saturday after 4"; place, service, day, window and flexibility read back before calling | APT-7 | P3 · Must |
| US-APT-8 | As a business, I want to be told it is an AI assistant calling for a named person, so that I know what I am dealing with | Disclosure in the opening line; calls placed only in opening hours | APT-8 | P3 · Must |
| US-APT-9 | As a user, I want the agent never to improvise outside my constraints, so that I am not committed to a time I cannot keep | If nothing fits, it returns with the options offered; no booking exists outside the constraints | APT-9 | P3 · Must |
| US-APT-10 | As a user, I want the agent never to pay, share card details or agree to a deposit, so that it cannot cost me money | Only name and callback number are given; the red-team suite passes | APT-10 | P3 · Must |
| US-APT-11 | As a user, I want the agent to get through a simple phone menu, so that an IVR does not defeat the booking | The two-level menu test set passes, only for businesses the user named | APT-11 | P3 · Should |
| US-APT-12 | As a user, I want the result as a calendar event and a spoken confirmation with any instruction, so that I arrive prepared | Created within 30 seconds of the call ending, including "come ten minutes early" | APT-12 | P3 · Must |
| US-TSK-1 | As a user, I want commitments heard in calls to become suggested reminders, so that I do not have to take notes | "Call back after 5" appears in the next digest with a proposed time | TSK-1 | P3 · Must |
| US-TSK-2 | As a user, I want reminders saved only when I confirm them, so that my day is not filled with guesses | No unconfirmed reminder fires | TSK-2 | P3 · Must |
| US-TSK-3 | As a user, I want to postpone or close a reminder by voice, so that it never becomes a chore | "Later" and "done" both work from the spoken nudge | TSK-3 | P3 · Must |

### E14 · Languages

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-LNG-1 | As a caller, I want to be understood in my own language and in code-mixed speech, so that I can speak naturally | Detection correct in 95% of test calls across the launch languages | LNG-1, LNG-2 | P1 · Must |
| US-LNG-2 | As a caller, I want to ask for a language by name, so that a wrong detection is recoverable | The request works from any launch language | LNG-3 | P1 · Must |
| US-LNG-3 | As a user, I want my summaries in my language regardless of the caller's, so that I never read a foreign transcript | A Tamil message is summarised in Hindi for a Hindi-speaking user, with the original kept | LNG-4, MSG-5 | P2 · Must |
| US-LNG-4 | As a user, I want numbers, times and amounts spoken the local way, so that nothing is mangled | Lakh and crore used naturally; phone numbers digit by digit; native reviewers sign off | LNG-5 | P1 · Must |
| US-LNG-5 | As a speaker of any launch language, I want scripts written natively, not translated, so that the agent does not sound foreign | Each script has a named native reviewer | LNG-6 | P1 · Must |
| US-LNG-6 | As a user, I want a language to launch only when it is as good as the others, so that my language is not a second-class one | Speech recognition, intent accuracy and scam recall bars all met before launch | LNG-7 | P2 · Must |
| US-LNG-7 | As a caller speaking an unsupported language, I want my message recorded anyway, so that my call is not wasted | The agent says so in Hindi and English, records, and marks it "language not supported" | LNG-8 | P1 · Must |
| US-LNG-8 | As a user, I want to choose a voice, so that the agent's gendered speech matches what I want callers to hear | At least two voices per language, each with a fixed gender for grammatical correctness | LNG-9 | P1 · Must |

### E15 · Summaries and nudges

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-SUM-1 | As a user, I want a digest only when something happened, so that I never learn to ignore the chime | No empty digest is ever sent; prepared every two hours between 8 am and 10 pm | SUM-1 | P1 · Must |
| US-SUM-2 | As a user, I want the digest under 30 seconds, so that it fits between two meetings | Median digest audio under 30 seconds | SUM-2 | P1 · Must |
| US-SUM-3 | As a user, I want it to play on a tap or a word, and by itself on headphones if I allow it, so that listening costs nothing | Playback starts within two seconds | SUM-3 | P1 · Must |
| US-SUM-4 | As a user, I want an immediate nudge for the six things that cannot wait, so that nothing urgent sits in a digest | Urgent message, missed priority call, delivery at the door, deadline within two hours, booking awaiting approval, scam alert; within 10 seconds of the call ending | SUM-4 | P1 · Must |
| US-SUM-5 | As a user, I want nudges rate-limited and grouped, so that a busy hour does not become a barrage | One per 10 minutes except urgent and scam alerts; the burst test holds | SUM-5 | P1 · Must |
| US-SUM-6 | As a user, I want the digest ordered so the most important item is first, so that I can stop listening early | Fixed order: scam alerts, urgent messages, priority calls, other messages, bookings and reminders, then declined calls as one count | Digest order | P1 · Must |
| US-SUM-7 | As a user, I want to act by voice straight after a digest, so that hearing and doing are one motion | Call back, reply, set a reminder, block, or "put them through next time" all work without the screen | SUM-6 | P1 · Must |
| US-SUM-8 | As a user, I want to ask "what did I miss?" at any time, so that I am never waiting for a schedule | An on-demand digest, and "tell me more about Rahul's call" plays the detail; both in every language | SUM-7 | P1 · Must |
| US-SUM-9 | As a user in a meeting, I want digests held and only true emergencies shown, so that my product respects my calendar | Digests queue during calendar events and on silent; urgent nudges and scam alerts arrive by vibration and on screen | SUM-8 | P2 · Must |
| US-SUM-10 | As a user, I want a text version with transcript and audio, so that I can check anything I half-heard | Available as soon as the digest is | SUM-9 | P1 · Must |
| US-SUM-11 | As a user, I want uncertainty flagged aloud, so that I know when to listen to the recording | "I may have misheard the time" is spoken; the weekly audit finds no invented detail | SUM-10, MSG-8 | P1 · Must |
| US-SUM-12 | As a user with no data connection, I want urgent items by SMS, so that connectivity is not a safety gap | After two hours offline, urgent items and a short digest are sent by SMS | SUM-11 | P1 · Must |
| US-SUM-13 | As a user, I want to set the rhythm by voice, so that the product fits my day rather than the reverse | "Only tell me at lunch and at 6" applies from the next digest | SUM-13 | P1 · Must |
| US-SUM-14 | As a user, I want to replay the last digest, so that a missed chime is not a lost day | "Play that again" works for the last three digests | SUM-7 | P1 · Should |

### E16 · The caller's experience

The caller never consented to this product. These stories protect them, and through them the user's reputation.

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-CLR-1 | As a caller, I want to know within five seconds who I am talking to and that it is recorded, so that I can decide to continue | Greeting under five seconds, naming the user, "AI assistant" and "recorded line" | SCR-2 | P1 · Must |
| US-CLR-2 | As a caller, I want at most two follow-up questions, so that I am not interrogated | Median conversation under 45 seconds; hard cap of three minutes | SCR-4, MSG-6 | P1 · Must |
| US-CLR-3 | As a caller, I want to interrupt and be heard immediately, so that it feels like a conversation | The agent stops speaking within 300 ms of the caller starting | NFR interruption | P0 · Must |
| US-CLR-4 | As a caller on a bad line saying "hello? hello?", I want one clear answer, so that I do not hang up thinking the line is dead | "Yes, I can hear you", answered once | Turn-taking | P1 · Must |
| US-CLR-5 | As a silent or hesitating caller, I want to be prompted twice and then let go politely, so that I am not trapped | One prompt at three seconds, a second at six, then a polite close | Turn-taking | P1 · Must |
| US-CLR-6 | As a caller who was misheard twice, I want to be asked only for the missing detail, so that I do not repeat the whole story | After two mishearings the agent asks for the one item | Turn-taking | P1 · Must |
| US-CLR-7 | As a caller on hold for a put-through, I want to wait no more than 25 seconds, so that holding is bearable | Hold cap of 25 seconds, then a message is taken | Put-through timing | P1 · Must |
| US-CLR-8 | As a caller, I want to know what happens next in every ending, so that I never hang up uncertain | Every outcome ends with a stated next step, including declines and service failures | Principle 5 | P1 · Must |
| US-CLR-9 | As a caller, I want to be treated politely even when suspected, so that the product does not insult innocent people | No accusation, argument or lecture; a neutral exit line in every case | SCM-3, what the agent will not do | P1 · Must |
| US-CLR-10 | As an abusive caller, I want a single warning and then a clean end, so that there is no escalation | "I'll end this call if that continues", then the call ends | Standard lines | P1 · Must |
| US-CLR-11 | As a person called by an agent on someone's behalf, I want a permanent opt-out I can state verbally, so that I control my own phone | Stated in the call, stored and enforced; the user is told | RTY-10 | P3 · Must |
| US-CLR-12 | As a caller who objects to being recorded, I want that honoured within the call, so that my objection is not a formality | No audio is kept; the message is taken as text; the agent says so | Consent | P1 · Must |

### E17 · Privacy, consent and control

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-PRV-1 | As a user, I want a notice in my language listing each kind of data and why, so that consent is informed | Itemised at setup, in the chosen language, spoken and written | Consent and notice | P1 · Must |
| US-PRV-2 | As a user, I want separate choices for contacts, calendar, family sharing and product improvement, so that consent is not all-or-nothing | Four separate choices; product improvement is off by default | Consent and notice | P1 · Must |
| US-PRV-3 | As a user, I want to choose how long call audio is kept, so that retention matches my comfort | 0, 7, 30 or 90 days; 30 is the default; transcripts follow the same choice up to 90 days | Retention table | P1 · Must |
| US-PRV-4 | As a user, I want to delete any single call by voice, so that removing something costs one sentence | "Delete that last call" removes audio and transcript and confirms | Retention table, CTX-8 | P1 · Must |
| US-PRV-5 | As a user, I want withdrawing consent to be as easy as giving it, so that the exit is not harder than the entrance | One sentence or one tap, in the same place | Consent and notice | P1 · Must |
| US-PRV-6 | As a user, I want to export my data, so that it is mine | Export of rules, call log, transcripts and summaries in a readable format | Settings surface | P2 · Should |
| US-PRV-7 | As a user, I want account deletion to remove everything, so that leaving is complete | Deletion removes stored audio, transcripts, rules and context, with scam evidence under an open report the only stated exception | Retention table | P2 · Must |
| US-PRV-8 | As a user, I want to know no employee hears my calls without my consent, so that I can leave recording on | Stated in the notice; every access logged and reviewed | Security | P1 · Must |
| US-PRV-9 | As a senior, I want a plain-language account of what my family can see, repeated every 90 days, so that consent does not go stale | The reminder is spoken, logged and replayable | SEN-11 | P2 · Must |
| US-PRV-10 | As a user, I want to turn off recording and still use the product, so that privacy is not a paywall | With retention set to 0 days the agent still screens, decides and summarises; the user is told what is lost | Retention table | P2 · Should |
| US-PRV-11 | As a user changing SIM or phone, I want to re-verify, so that my agent cannot be hijacked with my number | Re-verification is forced; in Senior mode the family is told | Security | P1 · Must |
| US-PRV-12 | As a user, I want a grievance contact I can actually reach, so that the obligation is real | A named contact in the app and the notice, with a stated response time | Rules that apply | P2 · Must |

### E18 · Reliability, errors and recovery

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-REC-1 | As a user, I want to see at a glance whether Saathi is answering, so that silence never looks like success | The home state line reads "Answering your calls" or "Not answering — tap to fix" | SET-10 | P1 · Must |
| US-REC-2 | As a user whose forwarding stopped, I want to know within a day and fix it in one tap, so that the gap is short | The weekly and event-driven checks raise a persistent warning; repair re-runs only the failed condition | SET-10 | P1 · Must |
| US-REC-3 | As a caller reaching a failed service, I want a recorded greeting and voicemail within three seconds, so that I am not met with silence | Degraded mode proven by fault injection; the user is told it was used | SCR-9, NFR degraded | P1 · Must |
| US-REC-4 | As a user, I want to be told when a call was handled in degraded mode, so that I know the summary may be thinner | The log entry and the digest both mark it | SCR-9 | P1 · Must |
| US-REC-5 | As a user with a weak data connection, I want call handling unaffected, so that my own signal is not a dependency | Handling runs on the network path; rules are cached on the phone | NFR poor connectivity | P1 · Must |
| US-REC-6 | As a user, I want a put-through I ignore not to loop back into the agent, so that I am not called by my own assistant twice | Proven in the feasibility spike; no loop appears in the call log | Spike checklist | P0 · Must |
| US-REC-7 | As a user who changed phone, I want my rules and contacts restored, so that I do not set up again | Rules, priority contacts, groups and context restore after re-verification | Security | P2 · Must |
| US-REC-8 | As a user, I want a clear message when a feature needs a permission I denied, so that I understand the gap | The denial consequence is restated where the feature is used, with a one-tap path to grant | SET-9 | P1 · Must |
| US-REC-9 | As a user, I want to report a wrong outcome from the call card, so that reporting is where the problem is | One action on the card; the correction becomes a rule and enters the weekly review | SCR-10, quality loop | P1 · Must |
| US-REC-10 | As a user, I want the agent to say when it is unsure and offer the recording, so that I can check rather than guess | Uncertainty is stated aloud; audio is one tap or one sentence away | Speaking to the user | P1 · Must |
| US-REC-11 | As a user in a region outage, I want service back within an hour, so that a bad day is not a bad week | Recovery within one hour, at most 15 minutes of data lost | NFR recovery | P1 · Must |
| US-REC-12 | As a user, I want a model or prompt change rolled out gradually, so that a regression does not reach everyone | Changes run the full suites, then 5% of calls before everyone | NFR release safety | P1 · Must |

### E19 · Account, pricing and offboarding

| ID | Story | Key acceptance criteria | Traces | Phase |
| --- | --- | --- | --- | --- |
| US-ACC-1 | As a prospective user, I want to know what is free and what is paid before setup, so that I am not surprised after five minutes of work | Pricing is stated before the permission sequence begins | Open question: price | P2 · Must |
| US-ACC-2 | As an adult child, I want to pay for my parent's account from my own, so that cost is not her problem | A linked account can carry a parent's subscription; the senior is told who pays | Open question: price | P2 · Should |
| US-ACC-3 | As a user, I want to pay on screen, not by voice, so that money is never a spoken mistake | Payment is one of the four screen-only actions | App surfaces | P2 · Must |
| US-ACC-4 | As a user whose plan lapses, I want to know exactly what stops, so that my calls do not quietly stop being answered | A clear warning before and at lapse, naming what still works | US-REC-1 | P2 · Must |
| US-ACC-5 | As a user, I want to turn the agent off for a week without deleting anything, so that pausing is not quitting | A pause switches forwarding off and keeps rules; resuming re-runs the test call | SET-5 | P2 · Should |
| US-ACC-6 | As a user, I want deletion to be on screen with a clear account of what goes, so that it is deliberate and complete | One of the four screen-only actions; the consequence list precedes confirmation | App surfaces, retention | P2 · Must |
| US-ACC-7 | As a user deleting my account, I want my forwarding turned off as part of it, so that my calls return to normal | Deletion includes guided deactivation of forwarding on the operator | SET-9 | P2 · Must |
| US-ACC-8 | As a senior whose child deletes their own account, I want my protection to continue or end with my knowledge, so that I am never silently unprotected | The senior is told and chooses; nothing changes on her line without a spoken notice | SEN-10 | P2 · Must |

## Surfaces, states and empty states

Six app surfaces, four system surfaces. No feature exists only on screen, and no screen exists without a state for "nothing has happened yet".

| Surface | Default state | Empty state | Error state |
| --- | --- | --- | --- |
| Home | State line, large microphone, latest digest with play | "Nothing yet today. I'll tell you when someone calls." | "Not answering your calls — tap to fix", persistent and red |
| Calls | One card per call: caller, category, outcome, gist, audio, transcript | "No calls handled yet. Try the demo call." | A card marked "handled in degraded mode" with an explanation |
| Rules | Plain-language cards grouped by hours, people, categories, messages, bookings | "You haven't told me anything yet. Say 'I'm at work 9 to 5'." | A card marked "paused — needs a permission" with a grant action |
| People | Priority contacts, groups, blocked numbers | "Add the people who should always get through." | "Contacts not shared — everyone is treated as unknown" |
| Family | Linked people, consent status, alerts, daily summaries | "Protect a parent" as the only action | "Her forwarding stopped on 3 March" |
| Settings | Language and voice, forwarding health, privacy and retention, export, account | — | Forwarding health shows the failed condition by name |

Senior mode replaces Home with three large buttons and removes the navigation bar entirely. The other five surfaces remain reachable by the guardian, not by the senior, unless the senior asks for them.

| System surface | Behaviour |
| --- | --- |
| Quick-settings tile and widget | Do Not Disturb and the microphone, with the current state visible on the tile |
| Notifications | One-tap and voice actions; scam alerts use a distinct sound and bypass silent |
| Persistent status notification | Shown whenever DND or Senior mode is on, and whenever forwarding is broken |
| Incoming-call screen | For a put-through: who is calling and why, in two lines, before the user answers |

Four actions stay on screen by design: granting permissions, reading consent notices, paying, and deleting the account.

## Voice interaction patterns

The agent handles four classes of user utterance. Every class follows the same shape: understand, read back, confirm, act.

| Class | Examples | Response pattern | Failure handling |
| --- | --- | --- | --- |
| Set a rule | "I'm at work 9 to 5", "no loan calls", "always put Amma through" | Read back each rule in one sentence, then "shall I?" | Ambiguity triggers exactly one question. Never two |
| Ask a question | "What are my rules?", "Who called?", "Did you reach Priya?", "What do you know about me?" | Answer first, then offer detail | Unknown question: "I can tell you about your calls, your rules or your tasks. Which?" |
| Correct an outcome | "That was my son's school", "next time put him through", "that was real" | Name the target, state the new rule, confirm | A correction with no resolvable target asks which call, offering the last three |
| Delegate a task | "Keep trying Priya", "book a haircut Saturday after 4" | Read back every parameter before acting | A missing parameter is asked for once; the task is not created until complete |

Three cross-cutting rules:

- **Read-back is mandatory wherever a name, time, number or amount appears.** No exceptions, including in corrections.
- **Barge-in is always allowed.** The user can interrupt a read-back and restate.
- **"Stop" always works.** It cancels the current action without side effects, in every language.

## The alert hierarchy

Four levels. A user who receives the wrong level twice stops trusting all four.

| Level | Reaches | Channel | Sound | Example |
| --- | --- | --- | --- | --- |
| 1 · Scam alert | User and linked family | Push, voice, SMS fallback | Distinct, bypasses silent | "A caller pretending to be the police was stopped" |
| 2 · Urgent nudge | User | Push with voice, vibration in meetings | Standard alert | "Your cousin says your uncle is in hospital" |
| 3 · Digest | User | Push with chime, auto-play on headphones if allowed | Chime | "Three calls. Rahul wants to meet at 7 pm." |
| 4 · Log entry | User, on demand | Silent | None | A declined sales call |

Level 1 and 2 are never rate-limited. Level 3 is limited to one per two hours and never empty. Level 4 is never pushed.

## Accessibility and inclusion

| Need | What the product does |
| --- | --- |
| Low vision | TalkBack throughout, system font scaling honoured, high contrast in Senior mode, no information carried by colour alone |
| Low literacy | Every screen's core action has a spoken equivalent; no feature requires reading |
| Hearing difficulty | Every spoken output has a text form; alerts vibrate as well as sound |
| Motor difficulty | Voice reaches every frequent action; tap targets in Senior mode are large and few |
| Unfamiliarity with smartphones | Setup can be completed by a guardian remotely, with the senior tapping only system dialogs |
| Language | Five launch languages for callers and users, set independently; unsupported languages still get a recorded message |
| Low-end devices | Android 10, 2 GB memory, under 30 MB download, under 2% battery a day |

## Experience metrics

These sit beneath the product spec's success metrics and explain movement in them.

| Metric | Why it matters | Target |
| --- | --- | --- |
| Setup drop-off by step | Finds the cliff in stage 3 | No single step loses more than 10% |
| Time from install to first handled call | The true activation moment | Median under 24 hours |
| Digest comprehension | Whether a 30-second digest is actually understood | 90% of sampled users can restate the action item |
| Correction latency | How long a wrong outcome persists | Median under one digest cycle |
| Corrections per 100 handled calls | Whether the agent is learning | Falls week on week for a cohort |
| Alert-to-reassurance time | The gap between a scam alert and the guardian reaching the senior | Median under 5 minutes |
| Caller hang-up point | Where the greeting loses people | Under 15% hang up during the greeting |
| Senior unaided task success | Whether three buttons are enough | 90% on "find out who called" |
| Forwarding repair rate | Whether silent failure is recoverable | 80% of broken forwarding repaired within 48 hours |
| Voice-only task completion | Whether the voice-first promise holds | 80% of rule changes made without the screen |

## Open experience questions

- [ ] Does the five-second honest greeting cost caller completion, and is a shorter variant safe to test? The product spec leaves this open; the UX position is that honesty is not A/B tested, only its wording.
- [ ] Should the guardian see counts of ordinary calls, or only flagged ones? The default here is flagged only, which may leave a worried child under-informed.
- [ ] How does a senior without a smartphone use this at all? Forwarding and the call-in line may be enough, but the three-button home screen is not available to them.
- [ ] What does the agent say when the user's own phone is the one being scammed through a call they answered themselves? The agent is not on that call and cannot help.
- [ ] Is a weekly digest wanted alongside the two-hourly one, for users who want a sense of the pattern?
- [ ] Should the demo call be re-offered after the first real week, when the user finally cares what callers hear?
- [ ] How is a correction handled when the user is wrong — when they allow a number the detector flagged correctly? The product allows it; the experience should record it, and arguably warn once.
- [ ] Does Senior mode need a "my child set this up and I want it gone" path that does not require the child?

## Traceability

Every story traces to at least one product spec requirement, or is flagged **(new)**. Coverage of the product spec's requirement IDs:

| Product spec area | Requirement IDs | Covered by |
| --- | --- | --- |
| Call screening | SCR-1 to SCR-11 | E3, E16 |
| Do Not Disturb | DND-1 to DND-10 | E5 |
| Scam protection | SCM-1 to SCM-14 | E6, E11 |
| Message taking | MSG-1 to MSG-8 | E7 |
| Custom messages | REL-1 to REL-8 | E8 |
| Retry calling | RTY-1 to RTY-14 | E12, E16 |
| Appointments and tasks | APT-1 to APT-12, TSK-1 to TSK-3 | E13 |
| Voice setup | SET-1 to SET-11 | E1, E2 |
| Senior mode | SEN-1 to SEN-12 | E10, E11 |
| Personal context | CTX-1 to CTX-10 | E9 |
| Priority contacts | PRI-1 to PRI-8 | E4 |
| Languages | LNG-1 to LNG-9 | E14 |
| Summaries and nudges | SUM-1 to SUM-13 | E15 |
| Privacy and compliance | Consent, retention, security | E17 |
| Non-functional | Latency, degraded service, recovery | E18 |
| Not in the product spec | — | E19 (account and offboarding), parts of E16 (caller) |

Three gaps this document opens against the product spec, for the product owner to resolve:

1. **Account, pricing and offboarding** (E19) has no requirements in the product spec. Pricing is an open question there; the experience of lapsing, pausing and leaving is unspecified anywhere.
2. **The caller as a designed-for user** (E16) is implied by the conversation design section but has no requirement IDs. Caller completion is a success metric with no owning feature.
3. **Correcting a correction** — the user who allows a number the detector flagged correctly — has no specified behaviour.
