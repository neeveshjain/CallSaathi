# CallSaathi

![CallSaathi](./assets/banner.png)

**Every missed call, answered. Every scam call, ended.**

CallSaathi is an AI voice agent that answers your phone when you can't. It talks to the caller in Hindi, Hinglish or English, finds out what they want, and then takes a message, declines the call, or ends it as a scam. You see who called and what they wanted in the app, with the transcript and the recording.

## What it does

- **Answers for you.** A call you don't pick up is forwarded to the agent, which greets the caller in your name and asks why they are calling.
- **Speaks the caller's language.** Hindi, Hinglish and English, switching with the caller.
- **Follows your rules.** You say "no loan or credit card calls" once; sales calls are declined from then on. The agent only talks. A rules engine on the server decides every outcome, so the AI cannot be talked out of a rule.
- **Stops scams.** A caller asking for an OTP or claiming to be your bank's fraud team is ended and the number blocked. A second, independent check reads every caller turn beside the conversation.
- **Tells you what happened.** Home lists each call with a one-line summary and plays a spoken overview of the day. Every call keeps its transcript and recording.
- **Knows your people.** Import your phone's contacts so callers show by name, and choose who always gets through, even on Do Not Disturb.

![Features](./assets/feature_banner.png)

## Quick start

```sh
docker compose up --build
```

Then open **http://localhost:3000**.

That is all. No `.env` file and no API keys are needed. The app opens in **demo mode**: invented calls, people, reminders and blocked numbers, so every screen has something to show. On a desktop browser it is drawn inside a phone-sized frame.

- **It is the real backend** running on invented data, so corrections, rules, blocking, Do Not Disturb and export all work and are saved.
- **Features that need a key say so.** Home shows "Key not set" for `OPENAI_API_KEY` and `DEEPGRAM_API_KEY`, and the voice agent stays up but refuses calls with the same message.
- **Ports:** `3000` is the app and its API; `7860` is the voice agent. To use others: `PORT=8080 AGENT_PORT=8081 docker compose up --build`.
- **Start again from nothing:** `docker compose down -v`.

Needs Docker Compose 2.24 or newer.

### Running the real app

Copy `.env.example` to `.env`, fill it in, and run the same command.

- **With a `.env`** the server uses its own database (`saathi.db`, separate from the demo's `demo.db`), starts empty, and begins at setup. Remove the `.env` and the demo is back as you left it. `DEMO_DATA=on` or `DEMO_DATA=off` forces either mode.
- **What each key switches on:** `OPENAI_API_KEY` for answering calls, instructions to Saathi, spoken summaries and the scam check; `DEEPGRAM_API_KEY` for the microphone in the app and, with `AGENT_TTS=deepgram`, the agent's Hindi voice. Real phone calls also need an Exotel number.
- **Real phone calls from Docker:** `docker compose --profile calls up --build` also starts a Cloudflare tunnel and prints a public address; give it to Exotel as `wss://<host>/ws`. It is off by default because it puts the agent on the internet.

The page served on port 3000 is handed the app's API token so it can call the API, so anyone who can open that port can use the app. That is right for a demo on one machine and wrong for a public address.

## How it works

```
caller ──> Exotel ──> voice agent (Python) ──> OpenAI Realtime
                            │
                            │  "what should I do with this call?"
                            ▼
                      Go server: rules engine, SQLite, REST API
                            ▲
                            │
                      mobile app (Expo / React Native)
```

| Part | Where | What it does |
| --- | --- | --- |
| Go server | repo root | The store, the rules engine that decides every call's outcome, the app's REST API, and an internal API for the agent |
| Voice agent | `backend/` | Answers calls from Exotel, runs the conversation with OpenAI Realtime (optionally speaking with a Deepgram voice), asks the server what to do, and saves the transcript, recording and outcome |
| AI helpers | `internal/ai/` | Deepgram hears what you say to Saathi in the app; OpenAI turns it into proposed rules, checks caller turns for scam signals, and speaks summaries. The model only proposes; the server checks and applies |
| Mobile app | `mobile/` | Home, Calls, Rules, People, blocked numbers, Do Not Disturb, setup and settings on the real backend. Tasks, bookings, Family and Senior mode are built as screens on demo data |

## Running it for development

Requirements: Go 1.27 or later, Python 3, Node 20 or later, and the Expo Go app on your phone.

Four terminals, from the repo root:

```sh
make dev            # 1. the Go server on :3000
make agent          # 2. the voice agent on :7860
make tunnel         # 3. a public address for the agent (Cloudflare quick tunnel)
make mobile-start   # 4. the app; scan the QR code with your phone
```

- **Without a `.env`**, `make dev` starts in demo mode, exactly as Docker does.
- **Each time the tunnel address changes**, put `wss://<tunnel-host>/ws` in the Exotel Voicebot applet.
- **The app finds the server through `mobile/.env`** (copy `mobile/.env.example`), which holds this computer's Wi-Fi address and the app's token. Keep the phone on the same Wi-Fi; if it still cannot reach the computer, run `cd mobile && npx expo start --tunnel`.
- **Your own mobile number is not a setting.** The app sends it to the server when you enter it in setup.

Two things are off until you switch them on in `.env`, because each needs a change in the Exotel dashboard first:

- `PUT_THROUGH=on` lets the agent hand a caller to your phone. The Exotel steps are in [BUILD_PLAN.md](./specs/BUILD_PLAN.md), under "What a live call needs from you".
- `STREAM_KEY_REQUIRED=on` makes the agent refuse any call stream that does not carry `?key=<STREAM_SECRET>`.

### Tests and checks

```sh
make test           # Go unit and integration tests
make lint           # go vet and golangci-lint
make agent-test     # the voice agent's tests (no network needed)
make mobile-check   # the app: lint, format check, type check, tests
```

`go test -tags live -v ./internal/ai/` runs the AI helpers against the real services.

### The app's development menu

In a development build, **long-press the Home tab** to choose where the data comes from: `live` (the backend) or one of the built-in demo states, such as first run, broken forwarding, offline, many calls, the family and senior views, and setup. Setup and the senior app have no tab bar, so there you long-press the very top edge of the screen. The same menu can send one sample notification of each level.

Demo setup runs against a simulated phone. To see its unhappy paths: code `000000` is wrong and `999999` has expired; choosing BSNL makes one forwarding code fail; choosing Vi makes the first test call fail.

Expo Go cannot run native Android code such as call screening and one-tap forwarding; those need an Expo development build.

## Project layout

| Path | Contents |
| --- | --- |
| `cmd/saathi/` | The server's entry point, and the demo data |
| `internal/policy/` | The rules engine. Pure functions only: no clock, storage or network. It has the final say on every action |
| `internal/store/` | SQLite access. The only place call content lives |
| `internal/api/` | `/v1/*` for the app, `/internal/*` for the voice agent, each with its own secret |
| `internal/ai/` | The model vendors: Deepgram and OpenAI. Nothing here can change a rule or a call |
| `internal/logging/` | The logger. It drops any attribute that would carry call content or a phone number |
| `internal/config/`, `internal/id/`, `internal/phone/`, `internal/httpx/` | Settings and generated secrets, ids and number hashes, phone-number normalisation, the router and the browser build's file server |
| `migrations/` | SQL, embedded in the binary and applied at start-up |
| `seed/demo.json` | The starting user, contacts and rule |
| `backend/agent.py`, `backend/call_runner.py` | The voice agent's server and its WebSockets to Exotel and OpenAI |
| `backend/call_logic.py` | What the agent is told, what it asks the rules engine, what is saved. No network code |
| `backend/speech.py` | The pre-rendered greeting and the Deepgram voice |
| `mobile/src/screens/`, `mobile/src/components/` | Screens grouped by flow, and shared components |
| `mobile/src/api/` | The data shapes the app reads, the real client and the mock client |
| `mobile/src/theme/`, `mobile/src/strings.ts` | Design tokens, and all user-facing copy |
| `Dockerfile`, `backend/Dockerfile`, `docker-compose.yml` | The two images and the one-command start |

## Secrets

Nothing secret is committed. Credentials live in `.env`, which is git-ignored; `.env.example` lists every setting with placeholder values. When no `.env` is present, the server makes the tokens it shares with the agent at random on first start and keeps them beside the database (`secrets.env`, also git-ignored).
