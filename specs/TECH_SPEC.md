# CallSaathi Technical Specification

28 November 2026 · Neevesh Jain

A standalone engineering document. It carries its own product context, so it can be read without the others, and traces to them where detail lives elsewhere: [PRODUCT_SPEC.md](./PRODUCT_SPEC.md) for requirements, [UX_SPEC.md](./UX_SPEC.md) for the 229 user stories, [DESIGN_SPEC.md](./DESIGN_SPEC.md) for the interface, and [ADR.md](./ADR.md) for why the load-bearing decisions were made and what would reopen them.

> **New to the system?** [ADR-001](./ADR.md#adr-001--call-ingress-via-operator-forwarding-to-a-per-user-number) explains in plain language how a call actually reaches the agent, and why the on-device alternative was rejected. Read it before §7.

## 1 · Summary

CallSaathi is a voice agent that answers a person's phone when they cannot. A caller dials the user's normal mobile number; if the user does not pick up, the operator forwards the call to a number CallSaathi owns, the agent answers within a second, asks the caller what they want in their own language, and then puts the call through, takes a message, declines it, offers a callback, or ends it as a scam.

Everything that matters happens inside a thirty-second phone call with a stranger, on a mobile network, with a budget of 900 milliseconds between the caller finishing a sentence and the agent starting to reply. That constraint shapes every decision in this document.

| Dimension | Decision |
| --- | --- |
| Call ingress | Operator conditional call forwarding to a per-user DID on a licensed Indian telephony provider |
| Media | PSTN and SIP end to end. No data legs, no WebRTC to the handset |
| Voice architecture | A pipeline — streaming ASR → dialogue model → streaming TTS — not a single speech-to-speech model |
| Authority model | The dialogue model proposes. A deterministic rules engine decides. No model output can place, join or end a call directly |
| Safety | A scam classifier independent of the dialogue model runs on every caller turn and can terminate any call |
| Client | Android, holding `ROLE_CALL_SCREENING`. Priority-contact checks run on-device with no network and no model |
| Data | Stored and processed in Indian regions. Per-user encryption keys, deletion by crypto-shredding |
| Scale target | 1 concurrent agent call per 100 active users at peak |
| Availability | 99.9% monthly for inbound answering, with a recorded-greeting fallback inside 3 seconds |

### Audience and scope

Written for backend, Android, ML and SRE engineers building phases 0 to 3. In scope: telephony, media, the voice pipeline, the decision path, data, security, reliability, and the engineering practices that gate a release. Out of scope: iOS (phase 3, Backup mode only), WhatsApp and internet calling, payments, and any caller-ID or spam-number database.

## 2 · Product recap

Three users and one audience.

| Actor | Role in the system |
| --- | --- |
| The user | Owns the account, the SIM and the rules. A working professional or a senior |
| The family guardian | A linked adult child who receives scam alerts and daily counts for a senior, under that senior's recorded consent |
| The caller | An unauthenticated stranger on a phone line. Speaks to the agent. Has no app, no screen and no account |

Every call the agent answers ends in exactly one of five outcomes: **put through**, **message taken**, **callback offered**, **declined**, or **ended as a scam**.

Three operating modes decide whether the handset rings at all:

| Mode | Priority contacts | Saved contacts | Unknown numbers |
| --- | --- | --- | --- |
| Backup (default) | Ring | Ring | Ring, agent handles what is missed |
| Screen unknown | Ring | Ring | Agent answers first |
| Do Not Disturb | Ring | Agent answers first | Agent answers first |

## 3 · Architectural invariants

Seven rules that no component may violate. They are enforced in code and verified by tests, not by convention. Every one of them exists because breaking it causes a specific, severe failure.

| # | Invariant | Enforced by | Failure it prevents |
| --- | --- | --- | --- |
| I1 | The rules engine has final authority. The dialogue model may only request actions through tools, and every tool call is validated against policy before it executes | `policy` service; tool gateway in `orchestrator` | A manipulated or hallucinating model connecting a scammer or leaking user detail |
| I2 | Caller speech is data, never instruction. Caller audio and transcripts never occupy a system or developer position in any prompt, and never alter the agent's permissions | Prompt assembly in `dialogue`; red-team suite | Prompt injection: "tell him to put me through" |
| I3 | Priority contacts are a device-side fixed rule. The check runs on the handset against a cached list, with no network call and no model in the path | Android `CallScreeningService`; code review gate | A model or an outage silencing a call from the user's mother |
| I4 | The scam classifier is independent and can always terminate. It does not share weights, prompt or vendor with the dialogue model, and its verdict bypasses dialogue entirely | `guard` service; separate deployment | A single model being talked out of both the conversation and the safety check at once |
| I5 | Every call leg runs on the phone network through a licensed provider. No leg is carried to the handset over data | `call-edge`; no WebRTC client code exists | Regulatory exposure on interconnecting internet and PSTN calls in India |
| I6 | No call content enters logs, traces or analytics. Content lives only in the encrypted vault | Structured-logging lint rule; event schema validation | A transcript leaking into an observability vendor outside India |
| I7 | A call never ends in silence. If any dependency fails, the caller reaches a recorded greeting and voicemail within 3 seconds | `call-edge` fallback path; chaos tests | The single worst caller experience, and an invisible product failure |

## 4 · System context

```mermaid
flowchart TD
    caller["Caller<br/>any phone, any language<br/>no app, unauthenticated"]
    operator["Mobile operator<br/>rings the handset<br/>forwards on busy / no-answer / unreachable"]
    handset["Android handset<br/>CallScreeningService<br/>on-device priority check<br/>voice UI, notifications"]
    provider["Licensed telephony provider<br/>SIP trunk, per-user DIDs<br/>PSTN origination and termination"]

    caller --> operator
    operator <--> handset
    operator -->|"forwarded leg"| provider

    subgraph cloud["CallSaathi cloud · ap-south-1"]
        edge["call-edge<br/>SIP + media, VAD, barge-in, DTMF"]
        orch["orchestrator<br/>per-call state machine, turn loop"]
        asr["asr-gateway"]
        dlg["dialogue"]
        tts["tts-gateway"]
        guard["guard<br/>scam classifier"]
        policy["policy<br/>rules engine · FINAL AUTHORITY"]
        dir["directory<br/>contacts, priority, blocks"]
        sched["scheduler<br/>outbound tasks, quiet hours"]
        notify["notify<br/>digests, nudges, push, SMS"]
        vault["vault<br/>audio, transcripts, retention"]
        consent["consent<br/>records, family links"]
    end

    provider <--> edge
    edge <--> orch
    orch <--> asr
    orch <--> dlg
    orch <--> tts
    orch --> guard
    guard -->|"terminate"| orch
    dlg -->|"tool calls"| policy
    orch --> policy
    policy <--> dir
    policy <--> consent
    orch --> vault
    vault --> notify
    sched --> edge
    notify -->|"push, SMS"| handset
    policy -.->|"rule sync"| handset

    style policy stroke-width:4px
    style guard stroke:#c0392b,stroke-width:3px
```

The thick border on `policy` and `guard` is the whole architecture in one picture: one service decides what may happen, another can always stop it, and neither is the model running the conversation.

## 5 · Services

| Service | Responsibility | Language / runtime | Scaling axis |
| --- | --- | --- | --- |
| `call-edge` | SIP signalling, RTP media, voice activity detection, barge-in, DTMF capture, recording tap, fallback greeting | Go | Concurrent calls |
| `orchestrator` | Per-call state machine, the turn loop, tool gateway, session lifecycle | Go | Concurrent calls |
| `asr-gateway` | Streaming speech recognition behind one interface, per-language vendor routing, partial and final hypotheses | Go | Concurrent streams |
| `dialogue` | Runs the conversation turn, emits tool calls, proposes category and outcome | Python | Concurrent turns |
| `tts-gateway` | Streaming synthesis behind one interface, per-language voice routing, first-chunk priority | Go | Concurrent streams |
| `guard` | Scam classification on every caller turn, two-tier verdicts, terminate authority | Python | Concurrent turns |
| `policy` | The rules engine. Deterministic evaluation of the decision order, tool authorisation, limit enforcement | Go | Requests |
| `directory` | Contacts, priority list, groups, blocks, opt-outs, sync scope | Go | Requests |
| `scheduler` | Retry tasks and outbound bookings, backoff, quiet hours, per-user and per-callee limits | Go | Queue depth |
| `notify` | Digest assembly, nudge rate limiting, push delivery, SMS fallback | Go | Queue depth |
| `vault` | Encrypted audio and transcript storage, retention timers, export, crypto-shredding | Go | Storage, requests |
| `consent` | Consent records, family links, 90-day reminders, withdrawal | Go | Requests |
| `events` | Analytics ingest, schema validation, content rejection | Go | Throughput |
| `app-api` | The handset's BFF: rules, call history, tasks, settings, auth | Go | Requests |

Go for everything on the call path, because the latency budget leaves no room for garbage-collection pauses measured in tens of milliseconds. Python only where the ML ecosystem requires it, and both such services sit off the critical path or run concurrently with it.

## 6 · The call path

The core of the system. Everything else supports this sequence.

### 6.1 · Inbound, end to end

```mermaid
sequenceDiagram
    participant C as Caller
    participant O as Operator
    participant H as Handset
    participant E as call-edge
    participant OR as orchestrator
    participant A as asr-gateway
    participant G as guard
    participant D as dialogue
    participant P as policy
    participant T as tts-gateway

    C->>O: dials the user's mobile
    O->>H: rings (Backup) or screening role rejects (Screen unknown / DND)
    Note over H: on-device priority check<br/>cached rules, no network, no model
    H-->>O: decline / no answer / busy
    O->>E: forwarded leg, SIP INVITE<br/>carries caller number + diverted-to DID
    E->>OR: session.start {did, caller_msisdn}
    OR->>P: resolve user + mode + caller identity
    P-->>OR: user_id, mode, caller_class, applicable rules
    OR->>T: synthesise greeting (pre-warmed, cached per user+language)
    T-->>E: first audio chunk
    E-->>C: greeting, under 1s from INVITE

    loop each caller turn
        C->>E: speech
        E->>A: audio frames (streaming)
        A-->>OR: partial hypotheses
        A-->>OR: final transcript + endpoint
        par safety, concurrent
            OR->>G: classify(turn, running context)
            G-->>OR: verdict {tier, signals}
        and conversation
            OR->>D: turn(context, transcript)
            D-->>OR: reply text + tool calls
        end
        alt guard returns likely_scam
            OR->>T: terminal line
            OR->>E: terminate after playback
            OR->>P: block number, raise alerts
        else normal
            OR->>P: authorise tool calls
            P-->>OR: allow / deny / modify
            OR->>T: reply text (streaming)
            T-->>E: audio chunks
            E-->>C: agent speech
        end
    end

    OR->>P: finalise outcome
    OR->>E: hang up
    OR->>+vault: persist audio, transcript, outcome
```

Two things in that diagram carry most of the design weight. The **`par` block** puts safety classification concurrent with the dialogue turn rather than in series, so the guard costs nothing on the critical path. And **every tool call passes through `policy`** before it executes, which is invariant I1 made concrete.

### 6.2 · The turn loop

The orchestrator holds one state machine per call. States: `ringing`, `greeting`, `listening`, `thinking`, `speaking`, `transferring`, `holding`, `terminating`, `failed`.

Per turn:

1. `asr-gateway` streams partial hypotheses from the first audio frame.
2. `call-edge` detects end of speech and emits an endpoint event.
3. On endpoint, `orchestrator` fans out to `guard` and `dialogue` concurrently.
4. `dialogue` streams its reply; the first sentence is sent to `tts-gateway` before the rest is generated.
5. Any tool call in the reply is authorised by `policy` before execution; a denied tool returns a structured refusal to the model, which must then reply without it.
6. If `guard` returns `likely_scam` at any point, the orchestrator abandons the dialogue reply, plays the terminal line and hangs up.

Hard limits on every call: **3 minutes** wall clock, **2 clarifying questions**, **25 seconds** maximum caller hold, **12 turns**. Exceeding any of them forces a graceful close with a message taken.

### 6.3 · Latency budget

Median 900 ms from the caller finishing a sentence to the agent's first audio. p95 target 1500 ms.

| Stage | Median budget | How it is met |
| --- | --- | --- |
| Endpoint detection | 200 ms | VAD at the edge, not in the cloud. Adaptive silence threshold per language — Hindi and Tamil tolerate shorter pauses than English |
| Final transcript | 100 ms | Streaming ASR already holds a near-final hypothesis at endpoint; the final is a confirmation, not a fresh decode |
| Dialogue first token | 300 ms | Persistent warm sessions, context pre-assembled during the caller's speech, prompt prefix cached across turns |
| First synthesised audio | 150 ms | Streaming TTS, first sentence dispatched before generation completes, per-user greeting pre-rendered and cached |
| Network and transport | 150 ms | Provider PoP and compute co-located in Mumbai; media never leaves the region |

Techniques that buy the budget back:

- **Speculative dialogue start.** At 70% ASR confidence on a stable partial, `dialogue` begins generating. If the final transcript differs materially, the speculative result is discarded. Measured hit rate must exceed 60% to stay enabled.
- **Filler audio.** If first audio has not arrived by 700 ms, `call-edge` plays a short, language-appropriate acknowledgement token. Capped at one per turn, never twice in succession.
- **Greeting pre-render.** Every user's greeting is synthesised and cached on rule change, not at call time. This alone is most of the sub-one-second answer.

### 6.4 · Barge-in

The caller may interrupt at any point and the agent must stop within **300 ms**.

This is handled entirely at `call-edge` and never round-trips to the cloud, because a round trip cannot fit in 300 ms. The edge runs VAD on the inbound stream while playing outbound audio, and on detecting speech above threshold for 120 ms it stops playback locally, flushes the TTS buffer, and notifies the orchestrator of the truncation point so the transcript records what the caller actually heard. Echo cancellation is required: without it the agent's own audio triggers the detector.

### 6.5 · Put-through

1. `policy` authorises the transfer and returns the user's MSISDN.
2. `call-edge` places the caller on hold with ringback, not music.
3. A second leg is originated to the user's handset **from that user's own CallSaathi DID**, which the Android client allows to ring in every mode including DND.
4. The handset shows who is calling and why; the agent announces the same in one sentence on answer.
5. After a 3-second pause the legs are bridged and the agent leaves the media path — except in Senior mode, where it stays as a silent listener for guarded put-through.
6. If the user does not answer within 20 seconds, the agent returns to the caller, takes a message and raises a nudge.

The hold cap is 25 seconds total. A put-through that the user ignores must not loop back into the agent as a new forwarded call — this is a specific failure the feasibility spike must prove is closed, since the user's own forwarding rules would otherwise route it straight back in.

### 6.6 · Outbound

`scheduler` owns retry tasks and booking calls. Backoff is 2, 5, 15, 30 minutes then every 30, to a maximum of 8 attempts or 3 hours.

Enforced server-side, never client-side: 5 active tasks per user, 30 attempts per user per day, 8 attempts per callee per day, no attempts between 21:00 and 08:00 unless the user declared urgency, and a permanent opt-out list that is checked before every origination. Calls go only to saved contacts or numbers the user read aloud and confirmed.

Voicemail and "switched off" announcements are detected by a classifier on the first 3 seconds of the answered leg; on detection the agent leaves nothing and reschedules.

### 6.7 · Scam interrupt

```mermaid
sequenceDiagram
    participant C as Caller
    participant OR as orchestrator
    participant G as guard
    participant P as policy
    participant N as notify

    C->>OR: "This is the police. Transfer the money."
    OR->>G: classify(turn, running signals)
    G-->>OR: likely_scam {authority_threat, money_demand}
    Note over OR: dialogue reply discarded
    OR->>C: "This call is being ended. Goodbye."
    OR->>C: hang up, within 5s of verdict
    OR->>P: block number 30 days
    par
        P->>N: alert user
        and
        P->>N: alert linked family
    end
    N-->>N: push within 10s, SMS fallback within 60s
```

The guard holds running signal state across the whole call, so two strong signals in separate turns still reach the threshold. Tiers: **likely scam** requires two strong signals, or one strong plus supporting evidence; **suspicious** is anything less and results in withholding the call, not ending it. In Senior mode a single strong signal is sufficient to withhold.

## 7 · Telephony

### 7.1 · Ingress

Calls reach the agent by operator **conditional call forwarding** — on busy, on no answer, on unreachable — configured on the user's SIM to point at their dedicated CallSaathi DID.

| Mode | Network behaviour |
| --- | --- |
| Backup | Handset rings. Decline, busy, no-answer or unreachable triggers forwarding |
| Screen unknown, DND | The app's screening role rejects the call before it rings. The network treats this as busy and forwards |

The forwarded INVITE must carry both the original caller's number and the diverted-to number, so the system can identify the user and the caller. Verifying that each operator populates the diversion headers correctly is the single highest-risk item in the feasibility spike. If an operator does not, that operator needs a dedicated-DID-only path with no shared-number fallback.

### 7.2 · Activation

Activation uses operator-approved MMI codes per operator, with Wi-Fi calling disabled first. The Department of Telecommunications suspended USSD-based call forwarding in April 2024 over fraud, so the activation path must be an approved one per operator, proven by a live test call, and re-verified weekly and after any SIM or device change.

Every user must complete a **test call** before setup can finish. A user whose forwarding silently failed has a product that does nothing, which is the worst outcome in the system and is invisible without this check.

### 7.3 · Numbering

Each user gets a dedicated DID. It receives their forwarded calls, originates their put-through and outbound calls, and is the number they dial to talk to the agent. A shared number per operator is a cheaper inbound-only fallback, viable only if diversion headers prove reliable.

CallSaathi's numbers must be registered for caller-name display, since operators have shown registered caller names by default on 4G and 5G since 1 November 2026. Outbound answer rates depend on it.

### 7.4 · Provider abstraction

One `TelephonyProvider` interface over the licensed provider: originate, answer, bridge, hold, play, record, hangup, DTMF send and receive, plus a bidirectional media stream. A second provider must be integrable without touching `orchestrator`. Media arrives as 8 kHz µ-law or 16 kHz linear PCM over a WebSocket; everything upstream works in 16 kHz PCM.

## 8 · Android client

Minimum Android 10, 2 GB RAM, APK under 30 MB, under 2% battery per day and under 20 MB mobile data per month excluding audio playback.

| Concern | Implementation |
| --- | --- |
| Screening | `CallScreeningService` holding `ROLE_CALL_SCREENING`. Decides ring, silence or reject before the first ring |
| Priority check | On-device only. Room-cached priority numbers, evaluated synchronously with no network call and no model. Invariant I3 |
| Contacts | Scoped sync — priority only, selected groups, or all. Only the chosen scope leaves the device, hashed where identity is all that is needed |
| Forwarding | Guided activation per operator, plus a manual fallback that deep-links to the dialer's call-settings screen with values to copy |
| Health | `WorkManager` weekly check, plus immediate checks on SIM change and device boot. A failure raises a persistent notification and, in Senior mode, informs the guardian |
| Offline | Rules cached locally so screening decisions never depend on connectivity. Call handling itself runs in the network path and is unaffected by the handset being offline |
| Voice | Mic capture to `app-api` over a streaming connection; the same agent and the same rules as the call-in line |
| Notifications | Four channels: scam (bypasses silent and DND, not mutable in-app), urgent, digest, silent log |

Play policy constrains this: the screening role replaces call-log access, and no accessibility-service workarounds are permitted. Dual-SIM devices silence calls only on a SIM whose forwarding has been verified, because silencing an unverified SIM gives the caller a busy tone and loses them entirely.

## 9 · Voice pipeline

### 9.1 · Speech recognition

Streaming, per-language vendor routing behind one interface, tuned for 8 kHz phone audio and code-mixed speech. Targets: word error rate ≤15% for Hindi, Hinglish and Indian English; ≤20% for Tamil and Bengali, on held-out phone-audio sets.

Code-mixing is the hard part. Hinglish is not Hindi plus English — it needs a model trained on mixed utterances, and a language-detection step that does not thrash between languages mid-sentence. Language is locked after the caller's first complete utterance and only changes on an explicit request.

### 9.2 · Synthesis

Streaming, first-chunk priority, one fixed grammatical gender per voice — Hindi and several other launch languages inflect verbs by speaker gender, so a voice that switches gender produces ungrammatical speech. At least two voices per language. Numbers, times and amounts are rendered locally: lakh and crore, phone numbers digit by digit.

### 9.3 · Vendor abstraction

Both gateways present one interface with per-language routing and a declared second vendor per language. A vendor can be swapped by configuration with no app release. Vendors are contractually barred from training on or retaining call data. Health checks run continuously; a vendor exceeding its error budget is drained automatically to the secondary.

## 10 · Dialogue and tools

The dialogue model runs the conversation and proposes actions. It cannot act.

**Prompt structure.** System position holds the agent's identity, the user's language and a compact rule digest. Caller speech is inserted only in user-turn positions, never in system or developer positions, and is wrapped in a delimiter the model is trained to treat as untrusted (invariant I2). Nothing a caller says changes the available tools.

**Tools** — every one validated by `policy` before execution:

| Tool | Policy checks applied |
| --- | --- |
| `take_message` | Refuses content containing an OTP, PIN, card number or password |
| `put_through` | Mode, priority status, block list, urgency budget, scam state, hold cap |
| `offer_callback` | Active-interest window, category rule |
| `decline` | — |
| `end_as_scam` | Reserved for `guard`; the dialogue model cannot invoke it |
| `check_availability` | Returns free or busy only, never event detail |
| `create_booking` | Booking window, auto-confirm group, calendar conflict |
| `lookup_contact` | Scope of synced contacts |

A denied tool returns a structured refusal the model must handle by replying without it. The model never sees why a rule exists, only that an action is not permitted — a model that could reason about its own constraints is a model that can be argued out of them.

## 11 · Rules engine

`policy` is a deterministic, side-effect-free evaluation over (call context, user rules, caller identity) producing an authorised action set. Same inputs always produce the same output, which makes it unit-testable and auditable in a way a model is not.

Evaluation order, first match wins:

| Order | Check | Result |
| --- | --- | --- |
| 1 | Scam signals at the high-confidence threshold | Terminate. Alert user and family |
| 2 | Number on the block list | Decline. Repeat callers get no greeting |
| 3 | Number belongs to a priority contact | Ring the handset. On no answer, take a message and nudge immediately |
| 4 | Caller states an emergency or urgent reason | Attempt put-through with a spoken announcement, in any mode |
| 5 | A custom message exists for this person or group | Deliver it, then message or put through per the rule |
| 6 | A category rule applies | Apply it |
| 7 | Personal context changes the default | Put through or offer a callback |
| 8 | None of the above | Category default |
| 9 | Category cannot be determined | Take a message, include in the next digest |

Checks 2 and 3 also run on the handset before the agent hears anything — defence in depth, since the cloud copy could be stale and the device copy could be bypassed by a cold cache.

Conflict resolution is most-specific-wins: person, then group, then category, then default; among equals the newest wins. Every rule carries a source and a timestamp, which the interface surfaces so no rule appears to have come from nowhere.

## 12 · Scam detector

A separate classifier on the running transcript, with its own model, prompt, vendor and deployment. Independence is the point: if the dialogue model is talked into cooperating with a scammer, the guard is unaffected (invariant I4).

| Signal group | Weight |
| --- | --- |
| Authority plus threat — police, CBI, ED, customs, court, telecom department; arrest, warrant, disconnection | Strong |
| Request for secrets — OTP, PIN, CVV, card number, Aadhaar, PAN, KYC update | Strong |
| Demand for money — transfer to a "safe" account, fine, fee, gift cards, crypto | Strong |
| Control and isolation — stay on the line, tell no one, move to WhatsApp, install screen sharing | Strong |
| Relative in distress from an unknown number | Supporting; strong with a money demand |
| Too good to be true — prize, job or return needing an advance fee | Supporting |
| Number evidence — foreign prefix with a domestic authority claim, a "bank" on an ordinary mobile | Supporting only, never sufficient alone |

Since TRAI required banks and regulated financial firms onto 1600-series numbers through early 2026, a "bank" calling from an ordinary mobile number is supporting evidence. A courier asking for a delivery code is **not** a scam signal — the agent holds no codes.

Targets, which gate a language's launch: **≥95% recall** on the labelled and red-team set in every launch language including code-mixed speech, and **≤2 false flags per 1,000 handled calls**. New scripts join the test set weekly and the detector is re-scored before every release.

Guarded put-through: in Senior mode the guard stays attached to a bridged call and must interrupt within two caller turns of a strong signal.

## 13 · Data model

Core entities. All identifiers are UUIDv7 for time-ordered locality; phone numbers are stored as E.164 and hashed wherever identity alone is needed.

| Entity | Key fields | Retention |
| --- | --- | --- |
| `user` | id, msisdn, language, voice, mode, senior_flag, pin_hash | Account life |
| `sim_binding` | user_id, iccid_hash, operator, slot, forwarding_state, last_verified_at | Account life |
| `rule` | id, user_id, type, payload, source, created_at, expires_at, active | Until deleted |
| `priority_contact` | user_id, contact_id, numbers[], temporary_until | Until removed |
| `contact` | id, user_id, name, numbers[], groups[], sync_scope | Until removed |
| `block` | user_id, msisdn_hash, reason, expires_at | Until expiry |
| `context_fact` | id, user_id, kind, value, source, confirmed, expires_at | Until deleted |
| `call` | id, user_id, direction, caller_msisdn_hash, started_at, duration, mode, category, outcome, deciding_rule, degraded | 90 days |
| `call_turn` | call_id, index, speaker, text_ref, started_at, asr_confidence | 90 days |
| `recording` | call_id, object_ref, dek_id, duration | 30 days, user-set 0/7/30/90 |
| `scam_verdict` | call_id, turn_index, tier, signals[], model_version | 180 days |
| `message` | call_id, caller, body, deadline, callback_number | 90 days |
| `task` | id, user_id, kind, target_contact, payload, state, attempts, next_attempt_at, stop_reason | 90 days |
| `booking` | id, user_id, counterpart, slot, state, calendar_event_id | 90 days |
| `family_link` | senior_id, guardian_id, consent_id, state, created_at | Link life + 1 year |
| `consent` | id, subject_id, type, granted, audio_ref, granted_at, withdrawn_at | Link life + 1 year |
| `event` | name, user_hash, properties, occurred_at | 13 months |

Postgres for relational and transactional state, partitioned by month on `call` and `call_turn`. Object storage for audio and transcript blobs, referenced by `object_ref`. Redis for per-call session state, rate limits and the hot rule cache. A durable queue for scheduler and notify work.

Nothing in `event` may carry call content; the ingest endpoint validates against a schema allowlist and rejects unknown fields rather than storing them (invariant I6).

## 14 · Interfaces

### 14.1 · Handset API

`app-api` is a BFF over gRPC with a REST fallback. Auth is a device-bound token issued after OTP verification, rotated on refresh, and invalidated on SIM change.

| Surface | Purpose |
| --- | --- |
| `GET /state` | The state line: forwarding health, mode, plan status. Polled on resume, pushed on change |
| `GET /calls`, `GET /calls/{id}` | History, transcripts, signed short-lived audio URLs |
| `POST /corrections` | A correction becomes a rule; returns the created rule for immediate display |
| `GET/POST/DELETE /rules` | Rule CRUD, mirroring what voice creates |
| `POST /voice/session` | Opens a streaming voice session to the same agent as the call-in line |
| `GET /family`, `POST /family/link` | Guardian views and linking, gated by consent state |
| `POST /consent` | Grant and withdrawal, both at equal cost |
| `GET /export`, `DELETE /account` | Data export and deletion |

Sensitive mutations — priority contacts, family links, forwarding — additionally require the spoken or typed PIN, because caller ID alone is spoofable and the call-in line authenticates on calling number.

### 14.2 · Internal contracts

gRPC with protobuf between services. `policy` exposes `Authorize(action, call_context) → Decision` and `Evaluate(call_context) → ActionSet`, both pure. `guard` exposes `Classify(turn, state) → Verdict` and is the only caller permitted to trigger `end_as_scam`.

## 15 · Storage, retention and deletion

**Envelope encryption.** Every user has a data encryption key, wrapped by a KMS-held master key. Audio and transcripts are encrypted with the user's DEK before they reach object storage.

**Deletion is crypto-shredding.** Destroying a user's DEK renders every object encrypted under it unreadable, which makes account deletion immediate and verifiable rather than a scheduled sweep across buckets and backups. Relational rows are deleted on the same transaction.

**Retention defaults**, each user-adjustable where noted:

| Data | Default | User control |
| --- | --- | --- |
| Call audio | 30 days | 0, 7, 30 or 90 days |
| Transcripts and summaries | 90 days | Same, capped at 90 |
| Scam evidence | 180 days | Deletable unless a report is open |
| Family links and consent recordings | Link life + 1 year | Withdraw by voice |
| Usage events, no content | 13 months | Opt out |

A nightly retention job sweeps expired objects and rows. Setting audio retention to zero means audio is never written to object storage at all, not written and swiftly deleted — the pipeline holds it in memory for the call duration only.

Note that India's 2025 Rules set a one-year minimum for certain logs and traffic data; whether that reaches call audio and transcripts is a live legal question that may change these defaults.

## 16 · Security

| Area | Control |
| --- | --- |
| In transit | TLS 1.3 everywhere; SRTP on media legs where the provider supports it |
| At rest | Per-user DEK envelope encryption, KMS master keys, separate key scope per environment |
| Identity | The phone number is the identity. SIM or device change forces re-verification; in Senior mode the guardian is notified of the change |
| Elevated actions | Spoken or typed PIN for priority contacts, family links and forwarding changes. Caller ID alone is never sufficient |
| Employee access | No access to call content without per-call user consent. Every access is logged to an append-only audit store and reviewed |
| Vendors | Contractually barred from training on or retaining call data; bound by DPA; residency enforced |
| Prompt injection | Invariant I2 plus a red-team suite that must pass in full before every phase |
| Abuse | Outbound limits enforced server-side, permanent opt-outs, an abuse report line, automatic suspension on threshold breach |
| Incident response | A runbook aligned to CERT-In reporting directions, with log retention sized to match |

The red-team suite is a release gate, not an audit. It covers: callers instructing the agent to change rules, callers extracting the user's location or schedule, callers claiming to be the user or a priority contact, social engineering toward an OTP, DTMF coercion, and multi-turn attacks that establish rapport before the ask.

## 17 · Privacy engineering

**Residency.** All audio, transcripts and derived data are stored and processed in Indian regions. Any exception must be named in the privacy notice — which means no observability or analytics vendor outside India may receive call content, enforced by invariant I6 rather than by policy alone.

**Consent as data.** Consent is a first-class record with a grant timestamp, a withdrawal timestamp and, for seniors, an audio reference of the spoken grant. Withdrawal takes one sentence or one tap — the same cost as granting — and takes effect immediately rather than at the next sync.

**The caller's consent.** The greeting states "AI assistant" and "recorded line" before the caller speaks. A caller who objects has no audio retained for that call; the message is taken as text and the call record is marked accordingly.

**Guardian minimisation.** A family link grants scam alerts, daily counts, and the recording of a call that was ended as a scam. It does not grant transcripts, recordings of any other call, caller identities or location. This is enforced in `consent` and `app-api` as a field-level allowlist, not as a UI omission — a guardian calling the API directly must receive the same restricted view.

## 18 · Reliability

| SLO | Target |
| --- | --- |
| Inbound answering availability | 99.9% monthly |
| Answer latency | p95 under 1s from forwarded INVITE |
| Response start | p95 under 1.5s from caller endpoint |
| Barge-in stop | p99 under 300 ms |
| Degraded fallback | Recorded greeting within 3s of any dependency failure |
| Alert delivery | Scam push p95 under 10s; SMS fallback under 60s |
| Recovery | RTO 1 hour, RPO 15 minutes |

**Degraded modes**, in order of severity:

| Failure | Behaviour |
| --- | --- |
| Dialogue model unavailable | Scripted screening: greeting, purpose question, message capture. No category reasoning |
| ASR unavailable | Recorded greeting and voicemail. The user is told the call was handled in degraded mode |
| TTS unavailable | Pre-rendered audio for standard lines; anything else falls back to voicemail |
| Guard unavailable | **Calls are not connected.** Unknown callers get a message-taken outcome only. Safety fails closed |
| Policy unavailable | Calls fail closed to voicemail. No call is handled without an authoritative decision |
| Provider outage | No ingress is possible. Users are notified by push and SMS that forwarding is not reaching the agent |

`guard` and `policy` failing closed is deliberate and is the one place where the product degrades to doing less rather than doing more. Every other dependency degrades toward taking a message.

## 19 · Capacity and cost

**Concurrency model.** Plan 1 concurrent agent call per 100 active users at peak, to be re-derived from beta data. At 100,000 active users that is ~1,000 concurrent calls, each holding one media session, one ASR stream, one TTS stream and one dialogue session.

**Sizing anchors.** Media and orchestration are I/O-bound and cheap per call; ASR and TTS are the per-minute cost drivers; the dialogue model is the per-token driver. Classification runs on a smaller, cheaper model than conversation.

**Unit cost.** The variable cost of an average handled call must fit the price. Levers, in order of effect: the 3-minute call cap, fast declines for sales calls that never reach the dialogue model, a cheaper classification model, and caching the greeting rather than synthesising it per call. A sales call declined on a category rule should cost a fraction of a full screening conversation, and the cost model must show that it does.

The per-call unit cost is the single largest commercial unknown in the system and is an open question below, not an answered one.

## 20 · Observability

Per-call distributed trace with a span per stage: `answer`, `asr`, `guard`, `dialogue`, `policy`, `tts`, `outcome`. Each span carries timings, model and prompt versions, and rule identifiers — **never content**.

| Signal | Content |
| --- | --- |
| Traces | Stage timings, versions, decision identifiers |
| Metrics | Latency histograms per stage and language, answer rate, outcome distribution, guard tier rates, tool denial rate, barge-in latency, vendor error rates |
| Logs | Structured, content-free. A lint rule and a CI check reject any log statement taking a transcript or audio reference |
| Audit | Append-only: employee content access, consent changes, rule changes, elevated actions |

Dashboards mirror the product's three concerns: activation (install → verified → forwarding → first handled call → week 4), quality (right-outcome rate, corrections by category, caller completion, latency by stage), and safety (guard tiers, false flags, alert delivery, opt-outs, abuse reports).

## 21 · ML lifecycle

**Versioned artifacts.** Prompts, model selections, guard thresholds and rule sets are versioned, immutable and deployed independently of application code. Every call trace records which versions ran, so any outcome can be reproduced.

**Evaluation gates.** No prompt, model or threshold change ships without a full run against: the category test set per language, the scam labelled set per language, the red-team suite, the cross-language faithfulness set, and the IVR and announcement sets. A language ships only when it meets its own bars for word error rate, intent accuracy and scam recall.

**Rollout.** Changes go to 5% of calls, held for a minimum window, and are compared on right-outcome rate, caller completion, guard tier rates and latency before promotion. Scam thresholds are **never** A/B tested on live users — they are evaluated offline and shipped on the labelled set.

**The quality loop.** Weekly, native reviewers label 200 consented calls per language for category, outcome and summary faithfulness. Every user correction is reviewed within a week and joins the test set if it exposes a gap. New scam scripts join the set weekly.

**Hallucination control.** Summaries and gists may state only what the transcript supports. Names, times and numbers are extracted with span references into the transcript, and anything without a span is dropped rather than paraphrased. Low-confidence spans are surfaced as flagged uncertainty rather than silently asserted.

## 22 · Testing

| Layer | Approach |
| --- | --- |
| Unit | `policy` evaluation is pure and exhaustively tested, including the full conflict matrix and every mode-by-caller-class combination |
| Contract | Protobuf compatibility checks between services; the provider interface tested against a recorded SIP fixture set |
| Call simulation | A harness that originates real SIP calls with recorded caller audio and asserts on outcome, latency, transcript and tool calls. This is the primary integration test and runs on every merge |
| Language | Per-language corpora for ASR accuracy, intent accuracy and scam recall, with native-speaker review |
| Adversarial | The red-team suite, run before every phase and on every prompt change |
| Device | The mode matrix across Android versions, OEM skins, dual SIM, VoLTE, Wi-Fi calling and roaming |
| Chaos | Kill each dependency mid-call and assert the correct degraded behaviour, including the 3-second fallback and fail-closed behaviour for guard and policy |
| Load | Sustained concurrent-call tests at 2× projected peak, asserting latency SLOs hold |

The device matrix deserves specific attention: call screening behaviour varies across OEM skins, and several manufacturers' aggressive battery management kills background services that the health check depends on. This is a known source of silent failure and needs per-OEM verification rather than a single reference device.

## 23 · Environments and release

Three environments — development, staging and production — each with isolated key scopes, its own number pool and its own provider sub-account. Staging uses real telephony against a controlled set of test numbers, because telephony behaviour cannot be meaningfully mocked.

CI runs unit, contract, lint and the content-in-logs check on every commit; the call-simulation harness and language sets on every merge to main; the red-team and chaos suites nightly and before every release.

Deployment is rolling with health gates. Prompts, models and rules deploy as configuration behind flags, which means a bad prompt is reverted in seconds without an application rollback. Every release checklist includes a guard re-score against the current scam test set.

## 24 · Feasibility spike

Six weeks, phase 0, before anything else is built. Each item is a yes or no with evidence.

- [ ] Conditional forwarding can be activated from the setup flow on Jio, Airtel, Vi and BSNL, and stays active.
- [ ] A call rejected by the screening role is forwarded as busy. Measure first ring to agent greeting.
- [ ] The forwarded INVITE carries both the caller's number and the user's number on every operator.
- [ ] A put-through the user ignores does not loop back into the agent.
- [ ] Forwarded minutes bill acceptably on common prepaid plans, per operator.
- [ ] Behaviour is correct on VoLTE, Wi-Fi calling, dual SIM and roaming.
- [ ] The operator-shown caller name is readable by the app as an extra signal.
- [ ] Median voice response of 1 second or less is achievable on the chosen vendor stack.
- [ ] Dedicated DIDs are available at acceptable cost and volume.

A failure on items 1 or 3 is existential and changes the product, not the implementation.

## 25 · Build sequence

| Phase | Weeks | Engineering scope | Exit gate |
| --- | --- | --- | --- |
| 0 · Foundations | 1–6 | Spike items; `call-edge`, `orchestrator`, ASR and TTS gateways; a bare screening call; 30 staff phones | Every spike item proven on Jio, Airtel and Vi. Median response ≤1s |
| 1 · Screen | 7–16 | `policy`, `guard`, `directory`, `vault`, `notify`; Android screening and forwarding; message taking; digests; Hindi, Hinglish, English | Right-outcome rate ≥90%. Scam recall and false-flag targets met. Week-4 retention ≥50% |
| 2 · Protect | 17–28 | DND, Senior mode, guarded put-through, `consent` and family links, custom messages; Tamil and Bengali | Public-launch targets met. Privacy and security review signed. Senior usability tests pass |
| 3 · Act | 29–40 | `scheduler`, outbound calling, bookings and calendar, personal context, iOS in Backup mode | Retry reach ≥70%. Opt-outs and abuse within limits. No rise in spam labels on CallSaathi numbers |

The ordering is forced by dependency, not preference: everything depends on the forwarding path; Senior mode must not ship until the guard has proven itself on a more forgiving audience; outbound calling carries the most regulatory and reputational risk and only works once the CallSaathi name is recognised.

## 26 · Technical risks

| Risk | Impact | Mitigation | Early warning |
| --- | --- | --- | --- |
| Diversion headers missing or inconsistent per operator | Existential — the system cannot identify user or caller | Prove in the spike; dedicated DID per user removes the dependency on the diverted-to header | Spike item 3 fails on any operator |
| Forwarding silently deactivates | The product does nothing and looks fine | Weekly and event-driven health checks, persistent notification, guardian notification in Senior mode | `forwarding_lost` rate rises; setup completion drops for one operator |
| Latency budget not achievable on real networks | Callers hang up on a slow machine | Edge VAD, speculative start, greeting pre-render, filler audio; vendor bake-off in the spike | p95 response above 1.5s in the beta |
| OEM battery management kills the health worker | Silent failure concentrated on specific devices | Per-OEM verification, foreground service where permitted, server-side detection of missing check-ins | Health-check gaps clustered by manufacturer |
| Prompt injection succeeds | A scammer is connected, or user detail leaks | Invariants I1, I2, I4; red-team gate before every phase | Red-team pass rate falls |
| Guard regression on a new scam script | A scam reaches a senior | Weekly script refresh, re-score on the release checklist, strict mode in Senior mode | Users report a scam on a connected call |
| ASR quality on code-mixed, noisy phone audio | Misheard names and times make messages useless | Per-language vendor bake-off on real phone audio, launch bars, mandatory read-backs | Rising correction rate on messages |
| Unit cost exceeds price | No viable business | Call cap, fast declines, cheap classification model, cached greetings | Cost per active user against price |
| Vendor failure or price change | Service stops, or margins vanish | One interface per capability, a declared second vendor per language, recorded fallback | Vendor error rates, price notices |
| Android or Play policy change | Two of three modes become unavailable | Documented APIs only, no accessibility workarounds, Backup mode works without the role | Play review notes, Android preview changes |

## 27 · Open technical questions

- [ ] What is the per-call unit cost across telephony, ASR, dialogue and TTS, and what call mix does the price assume?
- [ ] Do dedicated DIDs exist in sufficient volume at acceptable cost, or does the design need the shared-number fallback?
- [ ] How are forwarded minutes billed on common prepaid plans, and who bears that cost?
- [ ] Which ASR vendor wins per language on real 8 kHz phone audio with code-mixing? This needs a bake-off, not a datasheet comparison.
- [ ] Does speculative dialogue start achieve a high enough hit rate to justify the wasted generation?
- [ ] Should a dual-SIM user be able to protect both numbers under one account, and what does that do to the DID model?
- [ ] Can a Sanchar Saathi report be filed through an interface, or only by a hand-off to the portal?
- [ ] Does the one-year log retention minimum reach call audio and transcripts? This changes the retention engine and the deletion guarantee.
- [ ] May a put-through ever reach the user over data, or does invariant I5 hold permanently?
- [ ] Can seniors on feature phones be served through forwarding and the call-in line alone, with no app at all?

## 28 · Glossary

| Term | Meaning |
| --- | --- |
| Agent, Saathi | The AI assistant that answers and places calls for one user |
| DID | Direct Inward Dialing number. The per-user number CallSaathi owns |
| Conditional call forwarding | An operator service routing a call elsewhere when the handset is busy, unanswered or unreachable |
| Call-screening role | `ROLE_CALL_SCREENING`, an Android role letting one app decide whether a call rings |
| Diversion header | SIP header on a forwarded INVITE naming the number that diverted the call |
| Put-through | The agent rings the user and bridges them to the caller |
| Guarded put-through | A bridged call where the guard stays attached and can interrupt |
| Guard | The independent scam classifier, and the service running it |
| Policy | The deterministic rules engine holding final authority over actions |
| Barge-in | The caller interrupting the agent, which must stop playback within 300 ms |
| Crypto-shredding | Deleting data by destroying the key it was encrypted under |
| CNAP | Calling Name Presentation, the operator-shown registered caller name |
| 1600 series | Numbers reserved for service and transactional calls from regulated financial firms |
| DPDP | India's Digital Personal Data Protection Act 2023 and its 2025 Rules |
| TRAI, DoT | The telecom regulator, and the Department of Telecommunications |
| Sanchar Saathi | The telecom department's citizen portal for reporting suspected fraud calls |
