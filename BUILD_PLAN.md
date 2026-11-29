# CallSaathi Build Plan

29 November 2026 · Neevesh Jain

How the prototype in [SCAFFOLD_PROTOTYPE.md](./SCAFFOLD_PROTOTYPE.md) gets built, in parts. The React Native UI comes first, against mock data. The backend follows. Each part ends with lint, type checks and tests passing, and waits for a go-ahead before the next starts.

## Ground rules

- **Specs decide.** PRODUCT_SPEC, TECH_SPEC, UX_SPEC, DESIGN_SPEC and ADR are the source of truth. Copy on screens is verbatim from DESIGN_SPEC.
- **Text beats render** (confirmed 29 Nov). Where a PNG in `designs/` disagrees with the DESIGN_SPEC prompt it was generated from, the prompt wins. The PNGs are the visual reference for spacing and feel.
- **Expo for the UI.** The app is an Expo SDK 58 project, checked on a real phone through Expo Go (ADR-009). Native Android code waits for an Expo development build.
- **UI runs on mock data.** Screens read through `mobile/src/api/types.ts`. `mock.ts` serves fixtures now; a REST client replaces it in part B-6 with no screen changes.
- **Every screen draws its states:** loading, empty, error, offline and degraded where they apply, in light and dark.
- **AI is someone else's part.** Hrushikesh owns speech recognition, synthesis, the dialogue model and the scam classifier. This plan builds the interfaces and fakes around them, not the models.

## Status

| Part | Scope | Status |
| --- | --- | --- |
| UI-1 | App scaffold, theme, tab shell, Home | **Built** |
| UI-2 | Calls: list, detail, correction sheet, undo bar | **Built** |
| UI-3 | Rules, You hub, People, Blocked, What Saathi knows, suggestion cards | **Built** |
| UI-4 | Voice overlay, guardian Home card, Do Not Disturb, put-through screen | **Built** |
| UI-5 | Onboarding: promise to "You're set up" | **Built** |
| UI-6 | Tasks, task confirmation, booking approval, outbound booking, reminders | **Built** |
| UI-7 | Family: invite, setup mirror, dashboard, guardian scam alert, daily summary, remote edit, ended | **Built** |
| UI-8 | Senior mode: consent, home, who called, quiet, call family, scam alert, announce a caller, notices | **Built** |
| UI-9 | Settings: languages and voice, privacy, forwarding, rhythm, plan, export, delete | **Built** |
| UI-10 | Notifications | **Built** as far as JavaScript reaches; tile and widget not built (DECISIONS.md D-15, D-16) |
| B-0 | Go scaffold: one binary, config, content-free logging, health endpoint, lint, CI | **Built** |
| B-1 | Store: SQLite schema, seed, data access | **Built** |
| B-2 | Rules engine: decision order and tool authorisation | **Built** |
| B-3 to B-5 | Telephony, AI and the call loop | **Built differently:** `backend/agent.py` connects Exotel to OpenAI Realtime and asks the Go server what to do (ADR-010) |
| B-6 | REST API; app on real data | **Built** for Home, Calls (with recordings), Rules, People, Blocked numbers, Do Not Disturb, Settings, export, account deletion and the first-run check |
| B-7 | Put-through to the user's mobile | **Built, not yet proven on a real call.** Off until `PUT_THROUGH=on` and the two Exotel applets below are added |
| B-0 to B-6 | Backend | Planned |

## Part A · React Native UI

All 60 screens in `designs/`, grouped so each part is a usable piece of the app.

| Part | Screens | Design prompts | Stories it covers | Depends on |
| --- | --- | --- | --- | --- |
| **UI-1** | Scaffold, tokens, shared components, four-tab shell, Home: default, first run, broken forwarding, payment lapse, offline, outage | P-14 to P-17 | US-REC-1, US-REC-2, US-REC-5, US-REC-11, US-SUM-1, US-SUM-2, US-SUM-10, US-SUM-14, US-ACC-4 | — |
| **UI-2** | Calls list and empty states, call detail (message, scam, cross-language), correction sheet, undo bar | P-20 to P-25 | US-SCR-5, US-SCR-9, US-SCR-16, US-MSG-2, US-MSG-4, US-MSG-5, US-MSG-8, US-SCM-3, US-SCM-10, US-REC-9 | UI-1 |
| **UI-3** | Rules list and empty state, You hub, People, Blocked, What Saathi knows, context suggestion cards | P-26 to P-31, P-53 | US-SET-6, US-SET-7, US-SET-12, US-PRI-1, US-PRI-2, US-REL-4, US-CTX-1 to US-CTX-3, US-CTX-8 | UI-1 |
| **UI-4** | Voice overlay, guardian Home card, Do Not Disturb sheet and active state, put-through screen | P-18, P-19, P-32, P-34 | US-SET-3, US-REL-6, US-DND-1 to US-DND-3, US-DND-8, US-FAM-8 | UI-1 |
| **UI-5** | Onboarding: promise, number and OTP, language, consent, permissions, denial, SIM picker, forwarding, test call, voice setup, read-back, name, demo call | P-01 to P-13 | US-ONB-1 to US-ONB-14, US-PRV-1, US-PRV-2 | UI-4 (voice overlay) |
| **UI-6** | Tasks list, task confirmation, booking approval, outbound booking, reminders | P-35 to P-39 | US-RTY-1, US-RTY-3, US-RTY-9, US-APT-4, US-APT-7, US-APT-9, US-TSK-2, US-TSK-3 | UI-3 |
| **UI-7** | Family: empty and invite, setup mirror, dashboard, guardian scam alert, daily summary, remote edit and ended | P-40 to P-45 | US-FAM-1 to US-FAM-11, US-SEN-4, US-SEN-5 | UI-3 |
| **UI-8** | Senior scale: consent, home, who called, quiet and call family, scam alert, announce a caller, notice card | P-46 to P-52 | US-SEN-3, US-SEN-7, US-SEN-9 to US-SEN-13, US-SCM-17 | UI-1 |
| **UI-9** | Settings: languages and voice, privacy and recordings, forwarding and rhythm, plan, export and delete | P-54 to P-58 | US-LNG-3, US-LNG-8, US-PRV-3 to US-PRV-7, US-SUM-13, US-ACC-5, US-ACC-6 | UI-3 |
| **UI-10** | System surfaces: quick-settings tile, widget, four notification channels | P-33, P-59 | US-DND-1, US-DND-10, US-SUM-4, US-SUM-5 | Kotlin native code in an Expo development build; after B-6 |

P-60 (SMS) has no app screen. It is message text sent by the backend.

Files each part touches: `mobile/src/screens/<group>/`, new shared pieces in `mobile/src/components/`, fixtures and types in `mobile/src/api/`, copy in `mobile/src/strings.ts`, tests in `mobile/__tests__/`.

### What UI-first leaves as stubs

These need native code, a backend or a later part, and are wired in the part named:

| Stub | Wired in |
| --- | --- |
| Real recordings | **Done on real data.** The agent saves each call as a WAV and the app plays it |
| Digest audio on Home | **Done on real data.** The stored lines are spoken |
| "Reply" on a call | Needs the agent to place outbound calls |
| "Remind me" on a call | Reminders now come from the call itself: a commitment the caller asked for is offered on Home and saved on a yes |
| "Change the time" on a reminder, and "Change" on a suggested reminder | Needs a time picker; not designed |
| The due-reminder notification (P-39) | UI-10 |
| The voice overlay | **Done on real data.** It records, recognises (Deepgram), understands and reads back (OpenAI), and applies on a yes. On demo data it still plays a scripted exchange |
| The put-through screen is raised by mock data, and Answer and Message only dismiss it | Native incoming-call handling, after B-7 |
| Do Not Disturb's persistent notification | UI-10 |
| "Grant" on a rule that needs a permission; "change" contact scope | Kotlin modules, UI-5 |
| Help and About open a "not built yet" screen | No design exists |
| In Settings: "Save the file" after an export, "Pay for someone else", "Change plan", "Cancel", and "Write to us" say "not built yet"; pausing does not touch forwarding | Backend, payments (out of prototype scope) |
| Nothing pushes notifications. On real data the app asks the server every 15 seconds while it is open and raises a local notification for each new call | Real push needs an Expo development build and a push service |
| Remote editing can switch a parent's rules on and off; adding a contact for them is done by voice | AI part |
| The guardian's daily-summary notification (P-44) and the scam push | UI-10 |
| Senior mode: nothing is spoken aloud; "Hear all of them" and "Fix this" say "not built yet"; the full-screen cards are raised by mock data, and answering one only dismisses it | AI part and backend |
| Live transcript while speaking | The words appear when you tap to stop, not as you speak; streaming recognition is not built |
| On real data, forwarding in setup is done by hand step by step and the test call is real (DECISIONS.md D-63 to D-65). The SMS code is real when Twilio Verify is set up in `.env` (D-97) and simulated otherwise. Still simulated: the permission dialogs, and one-tap forwarding on Android | Kotlin modules in an Expo development build and the backend, after B-6 |
| "Change my voice" in setup | UI-9 |
| The under-18 exit screen (US-ONB-14): the design uses a checkbox, which leaves no way to declare being under 18 | Needs a design decision |
| Sanchar Saathi report: opens the portal, details are not sent to it | Open question in TECH_SPEC §27 |
| Payment sheet | Out of prototype scope |
| Real data for Tasks, Family and Senior mode | Outbound calling and multi-user accounts. What Saathi knows and Reminders are on real data |

### Copy written here because the specs give none

Review these in `mobile/src/strings.ts`; each is marked there with a "Not in the specs" comment:

- Calls: the "This was real" confirmation sheet (`genuine`), the report hand-off sheet (`report`), "Callback offered", "No calls match that.", and the generic failure line.
- Rules: the source line "from a call you corrected", the delete confirmation, "Rule deleted".
- People: the three confirmations after a long-press action.
- What Saathi knows: the empty line and "Deleted".
- Suggested reminder: "Reminder saved".
- Setup: a screen asking for the user's name (no screen in the specs collects it, but the greeting needs it), the lines under the three contact-scope choices, the "what stops working" lists for microphone, contacts and notifications, the operator picker, the "Set it by hand" screen, the typed-rules field, and the step names in the resume strip other than "call forwarding".
- Tasks and bookings: wherever DESIGN_SPEC writes "her", "him" or "he" about a person being called or booking (P-36, P-37), the app uses the name or "they". Also written here: "They called you directly", "You stopped this", "Nothing running.", the declined-booking line, and the toasts after Stop, "Try again tomorrow", "Later" and "Done".
- Family: every "her" / "she" about the parent, and "he" about the caller, is replaced by the name or "they" (P-40 to P-45). Also written here: the two fields that say who to invite (no screen in the specs collects the parent's name and number), the line on the scam alert saying this is all that is shared (US-FAM-4 asks for one), and a Close button on the alert.
- Senior mode: prompt text uses the guardian's name where DESIGN_SPEC writes "he" or "him" ("Stop sharing with Rohan"). In "Who called", the time in words is a heading above each group of calls, since the two-line rows leave no room for it.
- Voice overlay: a "Close" button and "Say it again" after a refusal.
- Do Not Disturb: the durations behind "Choose" (3, 4, 6, 8, 12 hours), and "End now" in a sheet opened from the quiet state line.
- Guardian card: "Help Amma fix it" uses the parent's name where DESIGN_SPEC says "Help her fix it", so the app does not assume a pronoun.

## Part B · Backend

The single Go binary from SCAFFOLD_PROTOTYPE.md §3. Telephony is **Exotel**; calls are forwarded to **020 4856 5367** (`+912048565367`). Credentials go in `.env`, never in the repo.

| Part | Scope | Spec | You can then |
| --- | --- | --- | --- |
| **B-0** | Go scaffold: layout, `go.mod`, lint, tests, `.env.example`, `make dev`, CI job | SCAFFOLD_PROTOTYPE §2, §3 | Run the binary and hit `/healthz` |
| **B-1** | Store: SQLite migrations for the eight entities, seed file, data access with tests | TECH_SPEC §13 | Seed the one demo user |
| **B-2** | Policy: `Evaluate` and `Authorize` as pure functions, full decision-order tests | TECH_SPEC §11, ADR-003 | Trust every outcome to a tested rule |
| **B-3** | Telephony: Exotel Voicebot stream over a WebSocket, 8 kHz ↔ 16 kHz PCM, barge-in with `clear`, the Passthru call details | TECH_SPEC §7.4 | Dial the number and hear a recorded greeting |
| **B-4** | AI skeleton: `speech`, `dialogue` and `guard` interfaces with scripted fakes. No vendor code | TECH_SPEC §9, §10, §12 | Hand Hrushikesh three interfaces to implement |
| **B-5** | Orchestrator: per-call state machine, turn loop, limits, outcomes written to the store. Runs end to end on the fakes | TECH_SPEC §6 | Simulate a full call in a test |
| **B-6** | REST API and digest text; app switched from mock to real client | TECH_SPEC §14.1 | See real calls in the app |
| **B-7** | Stretch: put-through to the user's mobile | TECH_SPEC §6.5 | Say "it's urgent" and get connected |

A real spoken conversation needs Hrushikesh's implementations behind the B-4 interfaces. Until then B-5 is proven by tests on the fakes, and a live call reaches the greeting and voicemail only.

## What a live call needs from you

Nothing here blocks building or unit-testing B-3; all of it is needed before the first real call.

**Exotel account**

- [ ] Confirm 020 4856 5367 is active on the account with incoming calls enabled (KYC complete).
- [ ] Confirm **AgentStream / the Voicebot applet** is enabled. It is a feature Exotel switches on per account; if "Voicebot" is not in the applet list when building a call flow, ask Exotel support to enable it.
- [ ] Say which region the account is in. The dashboard's API settings show the host: `api.exotel.com` or `api.in.exotel.com`.
- [ ] Put the Account SID, API key and API token in `.env`. These are only used to place calls (put-through, B-7).

**Reaching this machine**

- [ ] A Cloudflare quick tunnel: run `cloudflared tunnel --url http://localhost:3000` and put the `https://….trycloudflare.com` address it prints in `.env` as `PUBLIC_URL`. No account is needed. The address changes every time the tunnel restarts, so the Exotel flow has to be edited each time; keep the tunnel running during a demo.

**The Exotel call flow**

- [x] An App in the Exotel dashboard with a **Voicebot** applet pointing at `wss://<tunnel-host>/ws`, assigned to 020 4856 5367. Done and working.
- [ ] To lock the stream: change the applet URL to `wss://<tunnel-host>/ws?key=<STREAM_SECRET>`, then set `STREAM_KEY_REQUIRED=on` in `.env` and restart `make agent`.

**Put-through** (hands a caller to your phone when the rules say so)

- [ ] After the Voicebot applet, add a **Passthru** applet with the URL `https://<tunnel-host>/passthru`. The agent answers 200 when the caller should be connected and 302 when the call should end.
- [ ] On the Passthru applet's 200 branch, add a **Connect** applet. Set it to fetch the number to dial from a URL, `https://<tunnel-host>/dial`, which answers with the number you entered in the app (it is given only while a call is being put through). On the other branch, add a **Hangup**.
- [ ] Set `PUT_THROUGH=on` in `.env` and restart `make dev`.
- [ ] Test it: call from another phone, decline on yours, and tell the agent it is a delivery. Your phone should ring again, this time from 020 4856 5367. If you do not answer, the call comes back to the agent, which takes a message and does not ring you a second time.

The 200/302 convention is how I understand Exotel's Passthru applet to branch; it has not been tried against the real dashboard. If the applet branches differently, the fix is one line in `backend/agent.py` (`before_call`).

**Your phone**

- [x] Your own mobile number: entered in the app during setup, and sent to the server from there. It is not kept in `.env`.
- [ ] A second phone to call from, so you can decline on your own and watch it forward.

**From Hrushikesh**

- [ ] Which speech-recognition, speech-synthesis and language-model services he is using, and whether he will implement the three Go interfaces from B-4 directly or expose his work as a service this binary calls.

## Decisions

Every decision taken during the build, by you or by Claude, is recorded in [DECISIONS.md](./DECISIONS.md) with its reason. Its first section lists the five that most deserve a second look.
