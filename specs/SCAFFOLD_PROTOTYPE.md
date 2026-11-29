# CallSaathi Prototype Scaffolding Plan

29 November 2026 · Neevesh Jain

**Status: PLAN ONLY. Nothing has been built.**

This is the cut-down version of [SCAFFOLD.md](./SCAFFOLD.md) for a **single-user demo**. SCAFFOLD.md describes the skeleton of the production system (14 services, Postgres, Redis, NATS, S3, KMS, gRPC). None of that is needed to show one person's phone being answered by an agent. This document keeps only what the demo needs and says plainly what was cut and why.

Sources of truth are unchanged: [PRODUCT_SPEC.md](./PRODUCT_SPEC.md), [TECH_SPEC.md](./TECH_SPEC.md), [UX_SPEC.md](./UX_SPEC.md), [DESIGN_SPEC.md](./DESIGN_SPEC.md), [ADR.md](./ADR.md). Where the prototype departs from them, §7 lists the departure.

---

## 1 · What the demo shows

One user, one CallSaathi number, one phone. Someone dials the number and:

1. The agent answers with the honest greeting ("AI assistant", "recorded line") and asks the purpose (SCR-1, SCR-2).
2. It converses in Hindi, Hinglish or Indian English, with barge-in (SCR-3, SCR-4).
3. The call ends in exactly one of the five outcomes, decided by the rules engine, not the model (SCR-5, ADR-003).
4. A scam script is ended in one neutral sentence by a separate classifier, and the number is blocked (SCM-1 to SCM-3, SCM-7, ADR-004).
5. The user opens the app and sees the state line, the digest text, each call with gist, transcript and audio, and their rules (US-REC-1, MSG-4, SET-6).
6. One tap on a call ("Put through next time") creates a visible rule that changes the next call (SCR-10).

Stretch, last: an urgent caller is put through to the user's real mobile (TECH_SPEC §6.5).

### Not in the demo

| Cut | Why it can wait |
| --- | --- |
| Sign-up, OTP, multi-user | One user, seeded from a file |
| Screen unknown, DND, Senior mode, family links | Need the Android screening role and the consent service. Backup mode needs neither |
| Voice setup and in-app microphone | Rules are seeded; corrections cover the "teach it" moment |
| Retry calling, bookings, reminders, personal context | Phase 3 features |
| Push notifications, scheduled digests | The app polls; the digest is built on demand |
| Tamil, Bengali | Phase 2 languages |
| Billing, export, account deletion | No account to bill or delete |

---

## 2 · Stack

| Layer | Prototype | Production plan (SCAFFOLD.md) |
| --- | --- | --- |
| Backend | **One Go binary**, modules as internal packages | 12 Go services + 2 Python services |
| Service contracts | Go interfaces between packages | gRPC + protobuf + buf |
| Database | **SQLite**, one file | PostgreSQL 16, partitioned |
| Session state, rate limits | In memory | Redis |
| Queue | None | NATS JetStream |
| Audio storage | Local `data/recordings/` folder | S3 / MinIO, envelope-encrypted |
| Key management | None | AWS KMS, per-user keys |
| Local run | `make dev` runs the binary. **No Docker** | Docker Compose, 18 containers |
| Telephony | **Exotel**: the number 020 4856 5367 with a Voicebot applet streaming audio over a WebSocket | Licensed Indian provider |
| Client | **Expo SDK 58** (React Native 0.88), JS screens only, run in Expo Go (ADR-009) | RN 0.76 + 5 Kotlin native modules |
| App auth | One static token in `.env` | OTP, device-bound tokens, PIN |
| CI | One GitHub Actions workflow: Go vet + test, RN lint + typecheck + test | Three gated workflows |

Kept from SCAFFOLD.md unchanged: Go for the call path (ADR-008), React Native + TypeScript for the UI, `golangci-lint`, ESLint + Prettier, Jest, stdlib `testing`, `.editorconfig`, `.env.example` with no real secrets.

### Dependencies

| Where | Needed | Note |
| --- | --- | --- |
| Go | A WebSocket library, a pure-Go SQLite driver | Versions pinned when resolved with `go mod tidy`. ASR, TTS and LLM are called over plain HTTP/WebSocket, so no vendor SDK is imported |
| Mobile | Versions chosen by Expo SDK 58, not the pins in SCAFFOLD.md §4.1. Plus one audio-playback library | The playback library is new and needs your OK |

### To install on this machine

Go (`brew install go`) and `cloudflared` for a Cloudflare quick tunnel. The app needs only Node and Expo Go on a phone; a JDK and the Android SDK are needed later for the native Android parts. Docker is not needed.

---

## 3 · Layout

```
CallSaathi/
├── README.md                    setup steps, how to run the demo
├── SCAFFOLD_PROTOTYPE.md        this document
├── Makefile                     dev, test, lint
├── .env.example                 every variable, placeholders only
├── go.mod
├── .golangci.yml / .editorconfig
├── .github/workflows/ci.yml
├── cmd/saathi/main.go           the one binary
├── internal/
│   ├── telephony/               Provider interface + Exotel adapter
│   ├── speech/                  Recognizer and Synthesizer interfaces + one adapter each
│   ├── orchestrator/            per-call state machine, turn loop, hard limits
│   ├── dialogue/                prompt assembly, reply and tool proposals
│   ├── guard/                   scam classifier, own prompt and model
│   ├── policy/                  pure rules engine: decision order, tool authorisation
│   ├── store/                   SQLite access, embedded migrations
│   ├── notify/                  digest text in the fixed order
│   ├── api/                     REST for the app
│   └── logging/                 content-free structured logger
├── migrations/001_init.sql
├── seed/demo.json               the one user, their contacts and starting rules
├── data/                        SQLite file and recordings (git-ignored)
└── mobile/                      React Native app
    └── src/{theme,components,screens,api}/
```

Each `internal/` package maps to one service in TECH_SPEC §5, so splitting it out later is a move, not a rewrite. `telephony` and `speech` keep the vendor-swap interfaces TECH_SPEC §7.4 and §9.3 require.

---

## 4 · What each piece does

### 4.1 · Backend packages

| Package | Prototype scope | Spec |
| --- | --- | --- |
| `telephony` | Exotel Voicebot stream over a WebSocket: 8 kHz 16-bit PCM ↔ 16 kHz PCM, `clear` for barge-in, `mark` for what the caller heard, hang up | §7.4 |
| `speech` | Streaming recognition and synthesis for Hindi, Hinglish, English. Greeting synthesised once and cached | §9, §6.3 |
| `orchestrator` | States from §6.2. Guard and dialogue run concurrently per turn. Limits: 3 minutes, 12 turns, 2 clarifying questions | §6.1, §6.2 |
| `dialogue` | Caller speech only in user-turn positions. Tools: `take_message`, `put_through`, `offer_callback`, `decline` | §10, I2 |
| `guard` | Per-turn verdict with running signal state. Two tiers. Only caller of `end_as_scam` | §12, I4 |
| `policy` | `Evaluate` and `Authorize` as pure functions over (call context, rules, caller identity). Full decision order from §11 minus DND rows | §11, I1 |
| `store` | Tables in §4.2 | §13 |
| `notify` | Builds the digest text from stored calls in the PRODUCT_SPEC order | SUM-6, SUM-10 |
| `api` | Routes in §4.3 | §14.1 |

If any dependency fails mid-call, the caller hears a recorded line and can leave a voicemail: the Exotel call flow continues to a Greeting and Voicemail step when the stream ends or cannot be opened (I7). If `guard` is down, calls are message-only (ADR-005).

### 4.2 · Data

Eight of the 17 entities in TECH_SPEC §13, same field names:

`user` (one row) · `contact` · `rule` · `block` · `call` · `call_turn` · `scam_verdict` · `message`

Recordings are files on disk referenced from `call`. Transcript text lives in `call_turn` directly.

Left out: `sim_binding`, `priority_contact` (a flag on `contact` is enough), `context_fact`, `recording` as its own table, `task`, `booking`, `family_link`, `consent`, `event`.

### 4.3 · Routes

| Route | Purpose | Story |
| --- | --- | --- |
| `GET /healthz` | Liveness | — |
| `GET /exotel/stream` | Bidirectional audio WebSocket opened by Exotel's Voicebot applet | US-SCR-1 |
| `GET /exotel/passthru` | Call details from Exotel's Passthru applet (caller number, call id) | US-SCR-1 |
| Recorded greeting and voicemail | Configured in the Exotel call flow as the step after the Voicebot applet, so it works when this server is down | US-SCR-11 |
| `GET /v1/state` | State line: answering or not | US-REC-1 |
| `GET /v1/digest` | Digest text, on demand | US-SUM-8 |
| `GET /v1/calls`, `GET /v1/calls/{id}` | History, gist, transcript | US-MSG-4 |
| `GET /v1/calls/{id}/audio` | The recording | US-MSG-4 |
| `POST /v1/corrections` | A correction becomes a rule | US-SCR-16 |
| `GET /v1/rules`, `PATCH /v1/rules/{id}`, `DELETE /v1/rules/{id}` | List, switch off, delete | US-SET-7 |

### 4.4 · App screens

Seven of the 60, built to the DESIGN_SPEC tokens in light and dark:

| Screen | Design prompt |
| --- | --- |
| Home: state line and digest card | P-14, P-15 |
| Calls list, with empty state | P-20, P-21 |
| Call detail: message | P-22 |
| Call detail: scam | P-23 |
| Correction sheet with undo bar | P-25 |
| Rules list, with empty state | P-26, P-27 |
| You: the greeting callers hear, the CallSaathi number, forwarding codes to dial by hand | part of P-54, P-56 |

Each screen implements loading, empty and error states from the DESIGN_SPEC state catalogue. The microphone button is left off Home, because in-app voice is cut.

### 4.5 · Environment

`.env.example` holds placeholders for: `EXOTEL_NUMBER`, `EXOTEL_ACCOUNT_SID`, `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_SUBDOMAIN`, `PUBLIC_URL`, `STREAM_SECRET`, `USER_MSISDN`, `APP_API_TOKEN`, `HASH_PEPPER`, and later one key each for the ASR, TTS and LLM vendors.

---

## 5 · Build order

Each step ends runnable with tests passing.

| # | Step | You can then |
| --- | --- | --- |
| 0 | Scaffold: layout, manifests, lint, tests, CI, README, `make dev` | Run the binary and hit `/healthz` |
| 1 | Exotel stream, cached greeting | Dial the number and hear the greeting |
| 2 | Turn loop: ASR → dialogue → TTS, barge-in | Hold a conversation |
| 3 | Policy, tools, outcomes, store, seed | See each call end in one outcome, logged with its deciding rule |
| 4 | Guard, scam end, 30-day block | Read a scam script and be cut off |
| 5 | REST API and the app | Review calls and rules on the phone, correct one |
| 6 | Stretch: put-through to the user's mobile | Say "it's urgent" and get connected |

Steps 1, 2 and 4 cannot be fully tested without live vendor accounts. Their unit tests run against recorded fixtures; the real check is a phone call.

---

## 6 · Running the demo

Two ways to place the call:

1. **Dial 020 4856 5367 directly.** Proves the whole agent loop.
2. **Forward your SIM to it.** Proves the real path. From the phone's own dialler: `**67*02048565367#` (when busy), `**61*02048565367**30#` (when unanswered), `**62*02048565367#` (when unreachable). `##002#` cancels all three. Switch Wi-Fi calling off first.

Because the number is Indian, forwarding to it is an ordinary domestic forward: no international-forwarding setup, no ISD charges, and latency measured on it is representative. The three warnings in SCAFFOLD.md Appendix A about a US number no longer apply.

## 7 · Departures from the specs, for your yes or no

| # | Prototype choice | What it departs from | Why |
| --- | --- | --- | --- |
| 1 | One Go binary; `dialogue` and `guard` are Go packages calling hosted models | ADR-008 puts those two in Python | With hosted models there is no Python ML code to run, and one language halves the setup |
| 2 | SQLite, no Docker | TECH_SPEC §13 names Postgres | One user, one file, nothing to install |
| 3 | Guard uses a different model and prompt, but may share a vendor and process with dialogue | ADR-004 requires a separate vendor and deployment | Keeps the logical independence and concurrency; drops the operational separation |
| 4 | Recordings stored unencrypted on local disk | ADR-007 | Demo data only. Do not point real strangers' calls at it for long |
| 5 | No native Android modules, so Backup mode only | TECH_SPEC §8 | The on-device priority check (I3) only matters once the app can silence calls |

## 8 · What I need from you before step 1

- **Vendors.** Which ASR, TTS and LLM providers do you have accounts for? They must stream and handle Hindi, Hinglish and Indian English on 8 kHz phone audio. I have not picked any.
- **Exotel:** the number 020 4856 5367 with a call flow that streams to this server. See the checklist in BUILD_PLAN.md.
- **Installed:** Go and `cloudflared`. A JDK and the Android SDK are installed for the native Android parts later.
