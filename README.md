# CallSaathi

![IMG](./assets/banner.png)

A voice agent that answers your phone when you can't. It asks the caller what they want in their language, then puts the call through, takes a message, declines it, offers a callback, or ends it as a scam.

## Specs

Everything that defines the product lives in [`specs/`](./specs/):

| Document | What it covers |
| --- | --- |
| [PRODUCT_SPEC.md](./specs/PRODUCT_SPEC.md) | What the product does and why |
| [UX_SPEC.md](./specs/UX_SPEC.md) | The user stories |
| [DESIGN_SPEC.md](./specs/DESIGN_SPEC.md) | Tokens, components and the 60 screens; renders are in `designs/` |
| [TECH_SPEC.md](./specs/TECH_SPEC.md), [ADR.md](./specs/ADR.md) | Architecture and the decisions behind it |
| [SCAFFOLD.md](./specs/SCAFFOLD.md), [SCAFFOLD_PROTOTYPE.md](./specs/SCAFFOLD_PROTOTYPE.md) | The production skeleton, and the cut-down stack for the prototype |
| [BUILD_PLAN.md](./specs/BUILD_PLAN.md) | The parts, their order and their status |
| [DECISIONS.md](./specs/DECISIONS.md) | Decisions taken during the build, and why |

## What is built

- **Mobile app** (`mobile/`): design tokens in light and dark, the four-tab shell, Home in all its states, Calls (list, call detail, correction sheet), Rules, the You tab with People, Blocked numbers and What Saathi knows, the voice overlay, Do Not Disturb, the guardian card, the put-through screen, setup (onboarding), Tasks, bookings and Reminders, Family (the guardian's side), Senior mode, and Settings. Of the designed surfaces, only the Android quick-settings tile and home-screen widget are not built. With `mobile/.env` set it runs on the real backend for Home, Calls (with recordings), Rules, People, Blocked numbers, Do Not Disturb, Settings, export and account deletion; everything else still shows demo or empty data.
- **Backend** (repo root, Go): the store, the rules engine that decides every call's outcome, a REST API for the app, and an internal API for the voice agent.
- **Voice agent** (`backend/`, Python): answers calls from Exotel using OpenAI's Realtime API, asks the Go server what to do with each call, and saves the transcript, the recording and the outcome.
- **AI** (`internal/ai/`, Go): Deepgram recognises what you say to Saathi in the app; OpenAI turns it into proposed rules, checks each caller turn for scam signals beside the conversation, and speaks read-backs and the digest. The model only proposes; the server checks, reads back and applies on a yes. `go test -tags live -v ./internal/ai/` runs it against the real services.
- **Wired together:** a call to 020 4856 5367 is answered by the agent and shows up in the app's Home, Calls and Rules. A correction made in the app changes how the next call from that number is handled.

![IMG](./assets/feature_banner.png)

## Start it with one command (Docker)

```sh
docker compose up --build
```

Then open **http://localhost:3000**. That is the app, built for a browser and served by the Go server next to its API. Narrow the window to phone width for the intended layout.

- **No `.env` file and no API keys are needed.** With no `.env` the server starts in **demo mode**: invented calls (today's and earlier), people, reminders, blocked numbers and things Saathi knows, so every screen has something to show. Home says "Demo data". It is the real backend on invented rows, so corrections, rules, blocking, Do Not Disturb and export all work and are saved.
- **With a `.env`, it is the real app.** Copy `.env.example` to `.env`, fill it in and run the command again. The server then uses its own, separate database (`saathi.db`, not `demo.db`), starts empty, and begins at setup. Remove the `.env` and the demo is back as you left it. `DEMO_DATA=on` or `DEMO_DATA=off` forces either mode.
- **Secrets.** The four the server and agent share are made at random by the server on its first start and kept beside the database (`secrets.env`). The same is true of `make dev`, which also starts in demo mode with no `.env`.
- **What needs a key:** speaking or typing an instruction to Saathi, spoken summaries and the scam check need `OPENAI_API_KEY`; the microphone needs `DEEPGRAM_API_KEY`. Answering real phone calls needs `OPENAI_API_KEY` and an Exotel number. Home says "Key not set" for whichever is missing.
- **Ports:** `3000` is the app and its API; `7860` is the voice agent. To use others: `PORT=8080 AGENT_PORT=8081 docker compose up --build`.
- **Real phone calls:** `docker compose --profile calls up --build` also starts a Cloudflare tunnel and prints a public address; give it to Exotel as `wss://<host>/ws`. It is not started by default because it opens the agent to the internet.
- **Start again from nothing:** `docker compose down -v` removes the volume with the database, recordings and generated secrets.

The page is handed the app's API token so it can call the API, so anyone who can open port 3000 can use the app. That is right for a demo on one machine and wrong for a public address. Needs Docker Compose 2.24 or newer.

The rest of this README is for working on the code without Docker, with the app on a phone.

## Running the whole thing

Four terminals, from the repo root:

```sh
make dev            # 1. the Go server on :3000
make agent          # 2. the voice agent on :7860
make tunnel         # 3. a public address for the agent
make mobile-start   # 4. the app; scan the QR code with your phone
```

Then, each time the tunnel address changes, put `wss://<tunnel-host>/ws` in the Exotel Voicebot applet.

Setup's call-forwarding screens are real when the app is on live data: long-press the Home tab and pick `liveSetup` to go straight to them. They show one code per condition to dial by hand, then wait for you to call your own number from another phone. A fresh account (first run, or after "Delete my account") opens in setup by itself.

Two things are off until you switch them on in `.env`, because each needs a change in the Exotel dashboard first:

- `PUT_THROUGH=on` lets the agent hand a caller to your phone. The Exotel steps are in [BUILD_PLAN.md](./specs/BUILD_PLAN.md), "What a live call needs from you".
- `STREAM_KEY_REQUIRED=on` makes the agent refuse any call stream that does not carry `?key=<STREAM_SECRET>`, so the Voicebot URL becomes `wss://<tunnel-host>/ws?key=<STREAM_SECRET>`.

The app finds the Go server through `mobile/.env`, which holds this computer's Wi-Fi address. If the computer's address changes, or the phone is on a different network, update `EXPO_PUBLIC_API_URL` there and restart `make mobile-start`.

## Backend

Requirements: Go 1.27 or later.

```sh
cp .env.example .env   # then set APP_API_TOKEN, HASH_PEPPER, AGENT_API_TOKEN
make dev               # runs the server on :3000; http://localhost:3000/healthz
make tunnel            # a Cloudflare quick tunnel, so Exotel can reach this machine
make test              # Go unit and integration tests
make agent-test        # the voice agent's tests (no network needed)
make lint              # go vet and golangci-lint
```

On first run it creates `data/saathi.db` and seeds the one demo user, their contacts and a starting rule from `seed/demo.json`. Your own mobile number is not a setting: the app sends it to the server when you enter it in setup.

| Path | Contents |
| --- | --- |
| `cmd/saathi/` | The binary's entry point |
| `internal/policy/` | The rules engine. Pure functions only: no clock, storage or network. It has the final say on every action |
| `internal/store/` | SQLite access. The only place call content lives |
| `internal/logging/` | The logger. It drops any attribute that would carry call content or a phone number |
| `internal/config/`, `internal/id/`, `internal/phone/`, `internal/httpx/` | Settings from the environment, ids and number hashes, phone-number normalisation, the router |
| `migrations/` | SQL, embedded in the binary and applied at start-up |
| `internal/api/` | `/v1/*` for the app, `/internal/*` for the voice agent, each with its own secret |
| `internal/ai/` | The model vendors: Deepgram (speech recognition) and OpenAI (understanding, scam check, speech). Nothing here can change a rule or a call |
| `seed/demo.json` | The demo user |
| `backend/agent.py` | The voice agent's two WebSockets: Exotel and OpenAI Realtime |
| `backend/call_logic.py` | What the agent is told, what it asks the rules engine, what is saved. No network code |

## Mobile app

An Expo (SDK 58) React Native app. Requirements: Node 20 or later, and the Expo Go app on your phone.

```sh
make mobile-install   # install dependencies
make mobile-check     # lint, format check, type check, tests
make mobile-start     # start the dev server and show a QR code
```

To run it on a phone:

1. Install **Expo Go** from the App Store or Play Store.
2. Put the phone and this computer on the same Wi-Fi.
3. Run `make mobile-start`, then scan the QR code: with the Camera app on iPhone, or from inside Expo Go on Android.
4. If the phone cannot reach the computer, run `cd mobile && npx expo start --tunnel` instead.

In a development build, **long-press the Home tab** to pick where the data comes from: `live` (the backend, when `mobile/.env` is set) or a demo state from this list: healthy, first run, broken forwarding, payment lapse, offline, outage, load error, many calls, quiet today, guardian, quiet, three put-through variants, `guardianAlert`, four `family…` states, ten `senior…` states, `paused`, (the senior's three-button app and its full-screen cards), and `onboarding` / `onboardingResume`, which show setup instead of the tabs. The state applies to every tab. Setup and the senior app have no tab bar, so there you long-press the very top edge of the screen to open the same list.

The same list has **Send sample notifications**, which shows one notification of each level.

Setup runs against a simulated phone. To see its unhappy paths: code `000000` is wrong and `999999` has expired; choosing BSNL makes one forwarding code fail; choosing Vi makes the first test call fail.

The microphone opens the voice overlay, which plays a scripted exchange (there is no speech recognition yet); each tap on Home plays the next script. The bell icon at the top right of Home opens the Do Not Disturb sheet.

Expo Go cannot run the app's own native Android code (call screening, forwarding, notification channels). Those parts will need an Expo development build on an Android device; see ADR-009.

| Path | Contents |
| --- | --- |
| `mobile/src/theme/` | Tokens copied exactly from DESIGN_SPEC, and the theme provider. Senior mode is the `senior` scale |
| `mobile/src/components/` | Shared components: `StateLine`, `MicButton`, `DigestCard`, and others |
| `mobile/src/screens/` | Screens, grouped by flow |
| `mobile/src/api/` | The data shapes the app reads, and the mock client |
| `mobile/src/strings.ts` | All user-facing copy |
| `mobile/__tests__/` | Jest tests |

## Secrets

Credentials live in `.env`, which is git-ignored. Nothing secret is committed.
