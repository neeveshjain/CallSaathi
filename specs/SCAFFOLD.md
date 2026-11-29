# CallSaathi Scaffolding Plan

28 November 2026 · Neevesh Jain

**Status: PLAN ONLY. Nothing has been built.** This document describes the project skeleton to be generated on approval. No feature code, no business logic, and no implementation exists or is proposed here — every item below lands as a stub or a `TODO`.

Sources of truth: [PRODUCT_SPEC.md](./PRODUCT_SPEC.md), [TECH_SPEC.md](./TECH_SPEC.md), [UX_SPEC.md](./UX_SPEC.md), [DESIGN_SPEC.md](./DESIGN_SPEC.md), [ADR.md](./ADR.md). Nothing is introduced that those documents do not justify, except where §1.2 records a decision made outside them.

---

## 1 · Tech stack

The full stack on one page.

### 1.1 · Languages and runtimes

| Layer | Technology | Version | Source |
| --- | --- | --- | --- |
| Call-path services | **Go** | 1.23 | ADR-008; TECH_SPEC §5 |
| ML services (`dialogue`, `guard`) | **Python** | 3.12+ | ADR-008 |
| Mobile UI | **React Native + TypeScript** | RN 0.76, TS 5.7 | §1.2 — decided outside the specs |
| Mobile native modules | **Kotlin** (Android), Swift (iOS, phase 3) | Kotlin 2.0 | TECH_SPEC §8; invariant I3 |
| Contracts | **Protobuf + gRPC** | protobuf 1.36, grpc 1.69 | TECH_SPEC §14.2 |

### 1.2 · Data and messaging

| Concern | Technology | Source |
| --- | --- | --- |
| Relational store | **PostgreSQL** 16, monthly partitions on `call` / `call_turn` | TECH_SPEC §13 |
| Session, cache, rate limits | **Redis** 7 | TECH_SPEC §13 |
| Durable queue | **NATS JetStream** 2.10 | §13 says "a durable queue"; technology chosen in §2.2 |
| Blob store | **S3** (MinIO locally), envelope-encrypted before write | TECH_SPEC §13, §15 |
| Key management | **AWS KMS**, per-user DEK, crypto-shredding | ADR-007; TECH_SPEC §15 |
| Migrations | **golang-migrate** 4.18 | Not specified; default |

### 1.3 · Infrastructure

| Concern | Technology | Source |
| --- | --- | --- |
| Cloud | **AWS, ap-south-1 (Mumbai)** | §4 names `ap-south-1`; provider confirmed in §2.2 |
| Local development | **Docker Compose** | Not specified; smallest thing that runs the stack |
| Orchestration | **Deferred** — not needed to scaffold | — |
| CI | **GitHub Actions**, three gates | §23 describes gates, names no system |
| Residency | Indian region only; no call content leaves it | TECH_SPEC §17; invariant I6 |

### 1.4 · Tooling

| Purpose | Tool |
| --- | --- |
| Go lint | `golangci-lint` |
| Python lint / format | `ruff` 0.8.6 |
| TS/JS lint / format | `ESLint` 9 + `Prettier` 3 |
| Kotlin lint | `ktlint` via Gradle |
| Protobuf lint / codegen | `buf` v2 |
| Go test | stdlib `testing` |
| Python test | `pytest` 8.3.4 |
| RN test | `Jest` 29 + React Native Testing Library |
| Invariant I6 gate | `tools/logcheck` (in-repo) |

### 1.5 · Deliberately left open

Open questions in TECH_SPEC §27. Each gets an interface and no implementation; **no vendor SDK is imported anywhere in the scaffold.**

- Telephony vendor (Plivo / Exotel / Airtel IQ) → `pkg/telephony.Provider`
- ASR and TTS vendors, per language → `pkg/speech.Recognizer`, `.Synthesizer`
- Dialogue model vendor → inside `services/dialogue`
- RN state management — no doc justifies Redux or Zustand, so the scaffold uses React Context and nothing more

---

## 2 · Decisions

### 2.1 · Decided by the specs

Everything in §1 carrying a TECH_SPEC or ADR citation. The load-bearing ones:

| Concern | Choice | Source |
| --- | --- | --- |
| Services | 14, named in §3.2 | TECH_SPEC §5 |
| Client API | BFF (`app-api`), gRPC with REST fallback | TECH_SPEC §14.1 |
| Environments | dev · staging · prod, isolated key scopes | TECH_SPEC §23 |
| Release model | Prompts, models and rules as flagged config; 5% canary | TECH_SPEC §21, §23 |
| Mobile minimum | Android 10 (API 29), 2 GB RAM, APK < 30 MB | TECH_SPEC §8 |

### 2.2 · Decided outside the specs

| Concern | Choice | Note |
| --- | --- | --- |
| Repository layout | **Single monorepo** | Never addressed. The shared `.proto` boundary (§14.2) and cross-cutting CI gates (§23) are easier to enforce in one repo |
| Cloud provider | **AWS, ap-south-1** | §4 names AWS's region label but no doc states AWS |
| CI platform | **GitHub Actions** | §23 describes stages, names no system |
| Durable queue | **NATS JetStream** | Retry timing is DB-driven via `task.next_attempt_at`, so the queue needs durable work distribution, not delayed delivery — the lightest option is correct |
| **Mobile UI framework** | **React Native** | **Conflicts with ADR-006 and TECH_SPEC §8, which assume a Kotlin/Compose app. See §2.3** |

### 2.3 · React Native: what it does and does not change

React Native **does not remove Kotlin from this project — it relocates it.** Five capabilities the specs depend on have no React Native equivalent and remain native Android modules:

| Capability | Spec | Why it must stay native |
| --- | --- | --- |
| `CallScreeningService` + `ROLE_CALL_SCREENING` | §8 | A manifest-registered system service. No JS equivalent |
| On-device priority check | **Invariant I3** | Must run with no network and no model in the path |
| Forwarding activation (MMI, `PhoneAccountHandle`) | §7.2 | Telephony APIs |
| Health checks (`WorkManager`, SIM-change broadcast) | §8 | Background system APIs |
| Four notification channels, scam bypassing DND | DESIGN_SPEC P-59 | Channel configuration is native |

**The constraint that shapes the design.** Android imposes a hard deadline on responding inside `onScreenCall`. If the priority check crosses the RN bridge into JavaScript, a cold JS runtime can miss that deadline — and the failure mode is a call from the user's mother not ringing, which invariant I3 exists to make impossible.

So the architecture is:

```
  React Native (TypeScript)          Kotlin (native)
  ────────────────────────           ───────────────
  ~60 screens, navigation            CallScreeningService
  rules management UI        ──────▶ Room cache  ◀────── read directly,
  call history, settings     writes            in Kotlin, no bridge
  voice session UI                   ForwardingModule, HealthModule,
                                     NotificationModule
```

**The bridge is never in the call path.** React Native writes rules into Room; the screening service reads Room directly in Kotlin.

**What RN does not buy.** It does not unlock iOS feature parity. ADR-006 defers iOS because iOS exposes no pre-ring call disposition API — an OS limitation, not a language one. iOS still ships Backup-mode-only in phase 3.

**What RN does buy.** One codebase for the ~60 screens in DESIGN_SPEC P-01…P-60, and a phase-3 iOS app that is UI work rather than a second ground-up client.

> ⚠️ **This supersedes part of ADR-006.** The ADR process in ADR.md is append-only: a changed decision gets a new record, not an edit. **ADR-009 should be written** recording the RN choice, the native-module boundary, and the invariant I3 constraint above. I have not written it — say the word and I will.

### 2.4 · Defaults applied unless you object

`golang-migrate`, `golangci-lint`, `ruff`, ESLint + Prettier, `ktlint`. Container orchestration deliberately deferred — the scaffold needs Docker Compose and nothing more.

---

## 3 · Proposed layout

### 3.1 · Top level

```
CallSaathi/
├── README.md                  setup steps + spec→location map
├── SCAFFOLD.md                this document
├── Makefile                   one-command dev, build, lint, test
├── docker-compose.yml         local stack: postgres, redis, nats, minio
├── .env.example               every variable, no real secrets
├── go.mod                     single Go module for all Go services
├── buf.yaml / buf.gen.yaml    protobuf lint + generation
├── .golangci.yml
├── .editorconfig
├── .github/workflows/         three CI gates
├── proto/callsaathi/v1/       shared contracts — the service boundary
├── pkg/                       shared Go libraries
├── services/                  14 service modules
├── migrations/                SQL migration stubs
├── mobile/                    React Native app + native modules
├── tools/logcheck/            the invariant I6 CI gate
└── test/                      call simulation + red-team harnesses
```

**Why this shape**, each reason tied to a document rather than taste:

1. **`proto/` sits above `services/`.** §14.2 makes protobuf the contract boundary between services. No service should own the contract, and a breaking change should be visible in one diff.
2. **`pkg/` holds the vendor abstractions.** §7.4 and §9.3 both require a vendor be swappable without touching the orchestrator. Interfaces live here so no service imports a vendor SDK directly.
3. **`tools/logcheck/` is a directory, not a script.** Invariant I6 forbids call content in logs, and §20 says a CI check enforces it. A real home makes it a gate rather than a convention.
4. **`test/` is separate from service tests.** The call-simulation harness (§22) originates real SIP calls and asserts on outcome, latency and transcript. It belongs to no single service.
5. **`mobile/` not `android/`.** React Native means one tree with `android/` and `ios/` beneath it.

### 3.2 · Services

Twelve Go, two Python. Each gets a `README.md` stating responsibility, spec reference, and the invariants it enforces.

| Service | Lang | Responsibility | Spec |
| --- | --- | --- | --- |
| `call-edge` | Go | SIP, RTP, VAD, barge-in, DTMF, recording tap, fallback greeting | §5, §6.4, §7 |
| `orchestrator` | Go | Per-call state machine, turn loop, tool gateway | §5, §6.1, §6.2 |
| `asr-gateway` | Go | Streaming recognition, per-language vendor routing | §5, §9.1 |
| `tts-gateway` | Go | Streaming synthesis, first-chunk priority | §5, §9.2 |
| `policy` | Go | Rules engine. Final authority | §5, §11; ADR-003 |
| `directory` | Go | Contacts, priority, groups, blocks, opt-outs | §5, §13 |
| `scheduler` | Go | Retry and booking tasks, quiet hours, limits | §5, §6.6 |
| `notify` | Go | Digests, nudges, push, SMS fallback | §5, §18 |
| `vault` | Go | Encrypted storage, retention, export, shredding | §5, §15 |
| `consent` | Go | Consent records, family links, withdrawal | §5, §17 |
| `events` | Go | Analytics ingest, schema validation, content rejection | §5, §20 |
| `app-api` | Go | Handset BFF | §5, §14.1 |
| `dialogue` | Python | Conversation turn, tool proposals | §5, §10; ADR-002 |
| `guard` | Python | Scam classification, terminate authority | §5, §12; ADR-004 |

Three READMEs carry an extra section, because the behaviour is counter-intuitive and a new engineer will otherwise "fix" it:

- **`call-edge`** — why barge-in never round-trips to the cloud (300 ms at p99 cannot absorb one).
- **`policy`** — why it is a pure function, and why it fails *closed*.
- **`guard`** — why it shares no weights, prompt, vendor or deployment with `dialogue`.

### 3.3 · Shared Go packages

| Package | Contents | Spec |
| --- | --- | --- |
| `pkg/service` | Health endpoint, graceful shutdown — the shell every service runs in | §5, §18 |
| `pkg/config` | Environment config shape; loader is a TODO | §23 |
| `pkg/logging` | Content-free structured logger + forbidden-attribute list | Invariant I6; §20 |
| `pkg/telephony` | `Provider`, `MediaStream` interfaces. No vendor SDK | §7.4 |
| `pkg/objectstore` | `Store` interface; S3 and MinIO constructors stubbed | §13, §15 |
| `pkg/keymanager` | Per-user DEK issue / rotate / **shred** | ADR-007; §15 |
| `pkg/speech` | `Recognizer`, `Synthesizer`, launch language codes | §9.3 |

`pkg/telephony.Call` will carry a `DivertedFrom` field commented as the single field feasibility spike item 3 exists to verify. Per ADR-001, shared-number mode is only viable if operators populate it reliably — the difference between needing ~4 numbers and ~100,000.

### 3.4 · Mobile

```
mobile/
├── package.json               pinned RN, TS, test, lint deps
├── tsconfig.json
├── .eslintrc.cjs / .prettierrc
├── jest.config.js
├── index.js                   RN entrypoint
├── src/
│   ├── App.tsx                navigation shell
│   ├── theme/                 DESIGN_SPEC tokens, light + dark
│   ├── components/            StateLine, MicButton, CallCard, RuleCard…
│   ├── screens/               P-01…P-60, grouped by flow
│   ├── native/                TypeScript bindings to the Kotlin modules
│   └── api/                   app-api client stubs
├── android/                   native project + Kotlin modules
│   └── app/src/main/java/…/
│       ├── CallScreeningModule.kt      ROLE_CALL_SCREENING, invariant I3
│       ├── ForwardingModule.kt         MMI, PhoneAccountHandle, SIM detect
│       ├── HealthModule.kt             WorkManager, SIM-change receiver
│       ├── NotificationModule.kt       four channels, scam bypasses DND
│       └── RulesCache.kt               Room, read directly by the screener
└── ios/                        phase 3, Backup mode only (ADR-006)
```

Screens, grouped by DESIGN_SPEC prompt range:

| Directory | Screens |
| --- | --- |
| `screens/onboarding/` | P-01 … P-13 |
| `screens/home/` | P-14 … P-19 |
| `screens/calls/` | P-20 … P-25 |
| `screens/rules/` | P-26 … P-31 |
| `screens/live/` | P-32 … P-34 |
| `screens/tasks/` | P-35 … P-39 |
| `screens/family/` | P-40 … P-45 |
| `screens/senior/` | P-46 … P-52 |
| `screens/settings/` | P-53 … P-58 |

Senior mode is a **theme variant, not a second app** (DESIGN_SPEC Foundations): same components at a second scale, with navigation removed.

---

## 4 · What gets generated

### 4.1 · Manifests and pinned versions

| File | Pins |
| --- | --- |
| `go.mod` | Go 1.23. **Stdlib only** — see the constraint in §6 |
| `services/{dialogue,guard}/pyproject.toml` | `pytest==8.3.4`, `ruff==0.8.6`, `setuptools==75.8.0` |
| `mobile/package.json` | `react-native@0.76.5`, `react@18.3.1`, `typescript@5.7.2`, `@react-navigation/native@7.0.14`, `jest@29.7.0`, `eslint@9.17.0`, `prettier@3.4.2` |
| `mobile/android/gradle/libs.versions.toml` | Kotlin 2.0.21, AGP 8.7.3 — for the native modules only |
| `buf.gen.yaml` | `protocolbuffers/go:v1.36.3`, `grpc/go:v1.5.1` |

### 4.2 · Build, lint, format, test

- `Makefile` — `make dev`, `make build`, `make lint`, `make test`, `make proto`
- `.golangci.yml`; `ruff` in each `pyproject.toml`; ESLint + Prettier in `mobile/`; `ktlint` via Gradle
- `.editorconfig` across all four languages
- **Minimal passing tests**: a Go test proving the shared health endpoint answers; a Go test proving every `app-api` route is mounted and returns `501`; Python tests per ML service proving stubs raise; a Jest test proving the theme exports both palettes and that screen stubs render

Every stub raises or returns `501` — never a zero value a caller could mistake for a real result.

### 4.3 · Environment and local development

- `.env.example` with every variable and **no real secrets**. `.gitignore` already excludes `.env` while allowing `.env.example`.
- `make dev` — wrapping `docker compose up` — is **the single command** that brings the whole stack up from a clean checkout.

#### The one-command requirement

`docker-compose.yml` must start every service and backing store together, and **opening the exposed port must show our app, not a default server page.**

There is a wrinkle to settle first: **CallSaathi has no web app.** The product is 14 backend services plus a React Native mobile client. Left unaddressed, port 3000 ends up serving nginx's welcome page or a bare `{}`, which fails the requirement in spirit even if something technically responds.

**Resolution.** Port 3000 serves `app-api` — the BFF, the closest thing the backend has to "the app" — and `GET /` returns a **CallSaathi developer index**: the product name, the scaffold stage, every service with its live health status, and the mounted route inventory with each route's UX story ID. Unmistakably ours, and genuinely useful for checking the stack came up.

| Port | Service | What you see |
| --- | --- | --- |
| **3000** | `app-api` | **The developer index. This is the port you open** |
| 3001–3012 | the other 12 Go services | `/healthz` → `{"service":"policy","status":"ok","stage":"scaffold"}` |
| 3013–3014 | `dialogue`, `guard` | Same |
| 5432 | PostgreSQL | — |
| 6379 | Redis | — |
| 4222 / 8222 | NATS JetStream / monitoring | — |
| 9000 / 9001 | MinIO / console | — |

**Acceptance criteria.** The Docker setup is done when all of these hold from a clean checkout:

- [ ] `make dev` is the only command needed. No manual migration step, no seeding, no second terminal.
- [ ] `http://localhost:3000` renders the CallSaathi developer index — **not** an nginx/Apache default page, **not** a 404, **not** context-free JSON.
- [ ] The index lists all 14 services and shows each one's live health, so a failed container is visible in the browser rather than only in `docker compose logs`.
- [ ] Every service answers `GET /healthz` with `200` and its own name.
- [ ] PostgreSQL, Redis, NATS and MinIO all reach a healthy state, with compose `healthcheck` blocks and `depends_on: condition: service_healthy` so services don't race their stores.
- [ ] `docker compose down && make dev` works repeatedly without manual cleanup.
- [ ] No real secrets anywhere — compose reads `.env`, and only `.env.example` is committed.

**Two constraints on the index page.** It is gated to non-production by `ENV` — a page enumerating every internal service is an information leak in production, so it must not be reachable there. And it is **presentation of health state only**: no business logic, no data access, nothing that outlives the scaffold.

**React Native is not in Compose.** Metro runs on the host (`npm start` in `mobile/`, port 8081) and talks to `app-api` on 3000. Containerising Metro adds device-connectivity problems for no benefit, since the mobile build needs a JDK and Android SDK on the host regardless.

### 4.4 · Routes, migrations, UI shells

**Routes** — ~20 REST stubs in `services/app-api/routes.go`, each returning `501` and annotated with the UX story it serves (`/v1/state` → US-REC-1, `/v1/corrections` → US-SCR-16, and so on).

**Migrations** — `golang-migrate` pairs under `migrations/`, containing the table inventory from §13 as `TODO` comments rather than executable DDL. Schema design is a real decision and will not be smuggled in through a scaffold.

**UI shells** — one TSX file per screen group, every screen a `TODO` component rendering its own name. Theme tokens from DESIGN_SPEC Foundations, both palettes.

**Native module stubs** — five Kotlin files, each a registered TurboModule whose methods throw `NotImplementedError`, plus the manifest entries for the screening role.

### 4.5 · CI

Three workflows mirroring the gates in §23:

| Workflow | Trigger | Runs |
| --- | --- | --- |
| `commit.yml` | every push | Go build, vet, lint, test · Python lint, test · RN lint, typecheck, test · **logcheck** |
| `merge.yml` | PR to main | the above + call-simulation and language-set placeholders |
| `nightly.yml` | schedule | red-team and chaos suite placeholders |

Placeholder jobs exit zero with an explicit "not implemented" notice, so a green build never implies a suite ran.

---

## 5 · Spec → location map

| Spec area | Lands in |
| --- | --- |
| Decision order, rules (§11) | `services/policy` |
| Scam detection (§12, SCM-*) | `services/guard`, `proto/.../guard.proto` |
| Call path, turn loop (§6) | `services/orchestrator`, `services/call-edge` |
| Telephony, forwarding (§7, ADR-001) | `pkg/telephony`, `services/call-edge`, `mobile/android/…/ForwardingModule.kt` |
| Voice pipeline (§9) | `pkg/speech`, `asr-gateway`, `tts-gateway` |
| Data model (§13) | `migrations/`, `services/vault`, `services/directory` |
| Retention, deletion (§15, ADR-007) | `pkg/keymanager`, `services/vault` |
| Privacy, consent (§17) | `services/consent` |
| Analytics (§20) | `services/events`, `tools/logcheck` |
| Call screening, priority check (§8, **I3**) | `mobile/android/…/CallScreeningModule.kt`, `RulesCache.kt` |
| 229 user stories (UX_SPEC) | `services/app-api/routes.go`, `mobile/src/screens/` |
| 61 screens (DESIGN_SPEC) | `mobile/src/screens/`, `mobile/src/theme/` |

---

## 6 · Toolchain constraint

This machine has **Node 25.2.1** and **Python 3.14**, with network access. It does **not** have **Go**, **Docker**, or a **Java runtime**.

| Area | Verifiable here? |
| --- | --- |
| Python services, tests | ✅ Yes |
| RN lint, typecheck, Jest | ✅ Yes (Node present) |
| Go build, vet, test | ❌ No toolchain |
| Docker Compose | ❌ Not installed |
| Android native build (Gradle) | ❌ No JDK |
| Protobuf generation | ❌ `buf` + Go plugins unavailable |

**This forces one real decision.** Without Go I cannot run `go mod tidy`, so I cannot produce a `go.sum`. A `go.mod` pinning gRPC, pgx and the AWS SDK would reference modules it cannot resolve and **would fail to build**. The Go module therefore ships **stdlib-only** — which builds and tests cleanly the moment Go is installed — with the intended dependencies recorded here instead.

### Go dependencies to add once the toolchain exists

```
google.golang.org/grpc            v1.69.2
google.golang.org/protobuf        v1.36.3
github.com/jackc/pgx/v5           v5.7.2
github.com/redis/go-redis/v9      v9.7.0
github.com/nats-io/nats.go        v1.38.0
github.com/aws/aws-sdk-go-v2      v1.32.8
github.com/golang-migrate/migrate v4.18.1
```

`mobile/package.json` has no such problem — npm resolves from the network, so its versions are pinned normally.

---

## 7 · Checklist to be produced

Every item is structure or wiring. Nothing implements a feature.

**Repository**
- [ ] 14 service directories, each with a README naming responsibility, spec reference and invariants
- [ ] 7 shared `pkg/` packages — interfaces only, no vendor SDKs
- [ ] 3 protobuf contracts (`common`, `policy`, `guard`) — service shapes, no handlers

**Manifests**
- [ ] `go.mod` (stdlib only, reason documented inline)
- [ ] 2 × `pyproject.toml`, pinned
- [ ] `mobile/package.json`, pinned
- [ ] Gradle version catalogue for native modules

**Quality gates**
- [ ] `.golangci.yml`, ruff ×2, ESLint + Prettier, ktlint, `.editorconfig`
- [ ] Minimal passing tests: 2 Go, 9 Python, ~3 Jest
- [ ] `tools/logcheck` — structure present, scan logic a TODO

**Runtime**
- [ ] `.env.example`, no real secrets
- [ ] `docker-compose.yml` — all 14 services + PostgreSQL, Redis, NATS, MinIO, with healthchecks and `depends_on: service_healthy`
- [ ] **`app-api` exposed on port 3000**, serving the CallSaathi developer index at `/` — our app, never a default server page (§4.3)
- [ ] Health endpoints reachable on 3001–3014, one per remaining service
- [ ] `make dev` brings the whole stack up from a clean checkout in one command
- [ ] `docker compose down && make dev` repeatable with no manual cleanup
- [ ] `Makefile` with `dev`, `build`, `lint`, `test`, `proto`

**Stubs**
- [ ] ~20 REST routes returning `501`, each annotated with its UX story
- [ ] Migration pairs with the §13 table inventory as TODO comments
- [ ] RN screen stubs for P-01…P-60, grouped by flow
- [ ] Theme tokens, both palettes
- [ ] 5 Kotlin native module stubs + manifest entries for the screening role

**CI**
- [ ] 3 GitHub Actions workflows matching the §23 gates

**Docs**
- [ ] Root `README.md` with setup steps and the spec→location map
- [ ] **ADR-009** recording the React Native decision (see §2.3) — *not yet written*

---

## 8 · Confirmation

**No feature code will be written.** Specifically:

- Every Go function body is a `TODO(scaffold)` or returns a sentinel error.
- Every Python function raises `NotImplementedError`.
- Every Kotlin native method throws `NotImplementedError`.
- Every HTTP route returns `501 Not Implemented`.
- Every React Native screen is a `TODO` component rendering its own name.
- Migrations contain **no executable DDL** — table inventory as comments only.
- The developer index on port 3000 presents health state only. It is gated to non-production and carries no business logic.
- No vendor SDK is imported anywhere. Telephony, ASR, TTS and LLM choices stay open per §27.
- No library appears that the documents do not justify, except React Native itself, recorded in §2.2 and flagged for ADR-009.

**Nothing in this plan has been built.** The repository currently holds empty directories plus orphaned `__pycache__` artifacts from an interrupted run. Say the word and I will execute §7 exactly as listed.

---

## Appendix A · Telephony integration: Twilio

Operational guidance for standing up the prototype. Belongs in TECH_SPEC §7 or a `TELEPHONY.md` once it hardens; it lives here for now because it is how the scaffold gets its first real call.

### A.1 · Read this before forwarding to a Twilio US number

A Twilio US number is instant and needs no Indian KYC, which makes it tempting as the forwarding target. **Do not use it that way.** Three reasons, and the third is disqualifying on its own.

| Problem | Detail |
| --- | --- |
| **Operators often block it** | International call forwarding (ICF) is disabled by default on most Indian **prepaid** plans. You need ISD active and frequently a call to customer care to enable ICF. On some plans it is simply unavailable |
| **The user pays ISD, per call** | The forwarded leg bills as an international outgoing call **from the subscriber's number**. Fine for a dozen test calls. In production, every screened call costs the user ISD rates — the business cannot exist on this |
| **Latency measurements become meaningless** | TECH_SPEC §6.3 allocates **150 ms** to network and transport. India↔US round trip is ~250–300 ms at best. Every call would cross the Pacific twice, blowing the 900 ms budget before a model is even invoked. You would be measuring geography, not the product |

**So split the testing**, exactly as in the two-test plan:

| What you are proving | Number | Mechanism |
| --- | --- | --- |
| The backend answers a call, hears Hinglish, replies | **Twilio US** | **Dial the number directly.** No forwarding involved |
| Indian forwarding works and carries the diversion field | **Indian DID** (Plivo / Exotel / Airtel IQ) | Forwarding, four SIMs |
| Real latency against the §6.3 budget | **Indian DID** | Only an in-region number gives a valid number |

Twilio proves the *agent loop*. Only an Indian DID proves the *product*.

### A.2 · Twilio setup

1. **Create an account** at twilio.com. Note the **Account SID** and **Auth Token** — these go in `.env`, never in the repo.
2. **Buy a US number.** Console → Phone Numbers → Buy a number. Filter for **Voice** capability. Instant, no KYC friction.
3. **Expose your machine.** `ngrok http 3000` gives a public HTTPS URL that reaches `app-api` in Compose.
4. **Point the number at your webhook.** On the number's config page, set *A call comes in* → **Webhook**, `POST`, to `https://<ngrok-host>/twilio/voice`.
5. **Answer the webhook with TwiML** that opens a bidirectional media stream:

   ```xml
   <Response>
     <Connect>
       <Stream url="wss://<ngrok-host>/twilio/media" />
     </Connect>
   </Response>
   ```

6. **Handle the WebSocket.** Twilio sends JSON frames — `connected`, `start`, `media`, `stop`. Audio rides in `media.payload` as base64. You send audio back in the same shape, quoting the `streamSid` from `start`.

### A.3 · Four Media Streams details that matter to us

| Detail | Why it matters |
| --- | --- |
| **Audio is 8 kHz μ-law** | TECH_SPEC §7.4 says everything upstream works in 16 kHz PCM. `call-edge` must transcode both directions. Do not let μ-law leak past the edge |
| **The `clear` message** | Sending `clear` flushes Twilio's buffered outbound audio. **This is how barge-in is implemented** — without it, the agent keeps talking for seconds after the caller interrupts, and the 300 ms p99 in §18 is unreachable |
| **`mark` events** | Twilio echoes a `mark` when queued audio finishes playing. This is how the orchestrator knows what the caller actually heard before an interruption truncated it (§6.4) |
| **The `ForwardedFrom` parameter** | On a forwarded call, Twilio's voice webhook includes `ForwardedFrom` — the number that diverted. **This is the diversion field** ADR-001 and spike item 3 hinge on, and it maps directly to `pkg/telephony.Call.DivertedFrom`. Note it is only populated when the originating carrier passes it, which is precisely what the four-SIM test exists to find out |

### A.4 · Turning on forwarding to an international number

Only for a deliberate smoke test, with §A.1 understood.

**Prerequisites**, all four:

- ISD / international dialling active on the SIM
- International call forwarding (ICF) enabled — usually a customer-care request, not a self-serve toggle
- **Wi-Fi calling switched off** — with VoWiFi active, MMI codes often fail to reach the circuit-switched network
- Sufficient balance on prepaid, at ISD rates

**The codes.** Number in full E.164 with the `+`, dialled from the handset dialler:

| Condition | Code |
| --- | --- |
| On busy | `**67*+14155550123#` |
| On no reply (30s) | `**61*+14155550123**30#` |
| On unreachable | `**62*+14155550123#` |
| Check what is set | `*#61#` |
| **Cancel everything** | `##002#` |

Do **not** set unconditional forwarding (`**21*`) — it diverts every call including ones the user wants to answer, which is not the product.

**From the app**, the same codes go through an `ACTION_CALL` intent with `#` encoded as `%23`, and on dual-SIM devices the `PhoneAccountHandle` must be set explicitly or the code lands on the wrong line. This is `ForwardingModule.kt` in §3.4. The clean API — `TelephonyManager#setCallForwardingOption()` — is hidden and requires a privileged permission, the same wall ADR-001 documents.

**Verification is a test call, not a status query.** `*#61#` returns an operator-generated string that varies by carrier and language; parsing it is fragile. Place a real call and confirm the agent answers. This is why the test call is non-skippable in UX_SPEC US-ONB-9.

### A.5 · Where this lands in the scaffold

Stubs only — no vendor SDK is imported, per §1.5.

| Artefact | Contents |
| --- | --- |
| `pkg/telephony/twilio.go` | `TwilioProvider` implementing `Provider`. Every method a `TODO` |
| `services/call-edge` | `POST /twilio/voice` (TwiML) and `GET /twilio/media` (WebSocket) route stubs |
| `.env.example` | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_NUMBER`, `PUBLIC_WEBHOOK_URL` — **placeholders only** |

Twilio sits behind the same `Provider` interface as every other vendor, so swapping to Plivo or Exotel for the Indian DID is a constructor change, not a rewrite. That is the whole reason §7.4 mandates the abstraction.
