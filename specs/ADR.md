# CallSaathi Architecture Decision Records

Companion to [TECH_SPEC.md](./TECH_SPEC.md), [PRODUCT_SPEC.md](./PRODUCT_SPEC.md), [UX_SPEC.md](./UX_SPEC.md) and [DESIGN_SPEC.md](./DESIGN_SPEC.md).

An ADR records a decision that was expensive to make and will be expensive to reverse. It exists so that a year from now, when someone new asks "why don't we just do X?", the answer is a document rather than an argument.

### How to use this file

- **One decision per record.** If a record needs two decisions, it needs two records.
- **Records are append-only.** A decision that changes does not get edited — it gets superseded by a new record, and the old one is marked `Superseded by ADR-0NN`. The history is the point.
- **Every record names its revisit trigger.** A decision with no stated conditions for reopening becomes dogma.
- **Status values:** `Proposed` · `Accepted` · `Superseded` · `Deprecated`

### Index

| ID | Decision | Status | Date |
| --- | --- | --- | --- |
| [ADR-001](#adr-001--call-ingress-via-operator-forwarding-to-a-per-user-number) | Call ingress via operator forwarding to a per-user number | Accepted | 28 Nov 2026 |
| [ADR-002](#adr-002--a-voice-pipeline-rather-than-a-speech-to-speech-model) | A voice pipeline rather than a speech-to-speech model | Accepted | 28 Nov 2026 |
| [ADR-003](#adr-003--the-rules-engine-holds-final-authority) | The rules engine holds final authority | Accepted | 28 Nov 2026 |
| [ADR-004](#adr-004--the-scam-classifier-is-independent-of-the-dialogue-model) | The scam classifier is independent of the dialogue model | Accepted | 28 Nov 2026 |
| [ADR-005](#adr-005--guard-and-policy-fail-closed) | Guard and policy fail closed | Accepted | 28 Nov 2026 |
| [ADR-006](#adr-006--android-first-ios-deferred-to-phase-3) | Android first, iOS deferred to phase 3 | Accepted | 28 Nov 2026 |
| [ADR-007](#adr-007--deletion-by-crypto-shredding) | Deletion by crypto-shredding | Accepted | 28 Nov 2026 |
| [ADR-008](#adr-008--go-on-the-call-path-python-only-for-ml) | Go on the call path, Python only for ML | Accepted | 28 Nov 2026 |
| [ADR-009](#adr-009--react-native-on-expo-for-the-client-ui) | React Native on Expo for the client UI | Accepted | 29 Nov 2026 |
| [ADR-010](#adr-010--the-prototype-uses-a-speech-to-speech-model) | The prototype uses a speech-to-speech model | Accepted for the prototype | 29 Nov 2026 |

---

## ADR-001 · Call ingress via operator forwarding to a per-user number

**Status:** Accepted · 28 November 2026
**Deciders:** Product and engineering
**Affects:** Everything. This is the foundational decision of the system.

### Context

CallSaathi's agent has to get onto a phone call that a stranger placed to the user's own mobile number. There is no obvious way for a piece of software to do that. How the agent reaches the call determines the cost model, the setup experience, the platform strategy, the regulatory exposure and most of the top risks in the system — so this is decided first and everything else follows from it.

Three options were considered.

| Option | Mechanism |
| --- | --- |
| 1 · Network forwarding | The operator forwards unanswered calls to a number CallSaathi owns on behalf of that user. The agent answers there, in the cloud |
| 2 · On-device takeover | The app takes control of the live call on the handset, hears the caller, and speaks to them from the device |
| 3 · Carrier integration | An operator provisions the forwarding server-side as a value-added service, with no user activation step |

### Decision

**Option 1.** Calls reach the agent through operator conditional call forwarding to a dedicated number issued to each user.

Option 2 is rejected as not implementable. Option 3 is deferred, not rejected — it is the natural evolution of Option 1 and is recorded below as the revisit trigger.

### How it works, in plain language

CallSaathi gives you a second phone number, and tells your mobile network: *"if he doesn't pick up, send the call there instead."*

**You already use this.** Voicemail works exactly this way. When you miss a call and the caller hears "please leave a message", that is your network forwarding the call to a voicemail box. CallSaathi replaces that dumb voicemail box with something that talks back and makes decisions. Same plumbing, smarter destination.

What happens when someone calls you:

1. **Someone dials your normal number.** Nothing looks different to them.
2. **Your phone rings.**
3. **You don't pick up** — you're in a meeting, you declined it, your phone is in your bag.
4. **Your network notices.** It has a standing instruction from you: *if he doesn't answer, send it to this other number.*
5. **The call goes to CallSaathi's number for you.** It is a real phone number, but it lives in our system instead of on a SIM card. That is all "virtual number" means.
6. **CallSaathi answers within a second** and asks the caller what they want, in their language.
7. **It decides what to do** — ring you back because it's urgent, take a message, politely decline a sales call, or hang up on a scammer and warn you.
8. **You get a short summary** when you're free.

The caller never knows they were redirected. They dialled one number and someone answered.

**What the user does, once.** Three settings are switched on during setup, one tap each — forward if busy, forward if unanswered, forward if unreachable — and then a test call proves it actually worked.

**Why the phone sometimes doesn't ring at all.** In Senior mode and Do Not Disturb the app declines unknown calls before the phone makes a sound. The network reads that as "busy" and forwards the call down the same path. The phone just stayed quiet.

### Why Option 2 was rejected

Not a hard engineering problem — a missing platform capability. An agent that takes over a live cellular call needs three things, and Android grants third-party applications none of them.

| Capability needed | Android reality |
| --- | --- |
| Hear the caller | `MediaRecorder.AudioSource.VOICE_CALL` / `VOICE_DOWNLINK` / `VOICE_UPLINK` require `CAPTURE_AUDIO_OUTPUT`, a `signature\|privileged` permission. Available only to apps signed with the platform key or shipped in the privileged partition. Tightened further in Android 10 |
| Speak to the caller | No public API has ever existed to inject audio into a cellular uplink, at any API level. Call media runs modem → audio HAL and bypasses the application mixer, which is also why `MediaProjection` cannot reach it |
| Ship it on Play | The Accessibility-service workaround used by call-recording apps was banned by Google Play policy in 2022, specifically for this use |

What the platform *does* offer is call control without call media:

| API | Grants | Withholds |
| --- | --- | --- |
| `CallScreeningService` | Allow, reject or silence a call **before** the first ring | Any audio. Any post-answer action |
| `InCallService` (default dialer role) | Answer, hang up, hold, mute, DTMF, audio routing | Call audio, inbound or outbound |

So even as the default dialer, the app can answer the call and then sit there mute — unable to hear the caller or speak to them.

**The one workaround, and why it fails.** Acoustic loopback: answer, force speakerphone, capture the caller through the device microphone, play synthesised speech out of the speaker. It technically functions and fails the product outright. The handset must be out of a pocket, in a quiet room, audible to everyone nearby — precisely not the meeting the user is sitting in. Add echo, battery drain, and the user hearing every screened call out loud.

**The only real route to Option 2** is shipping as a privileged system application via OEM preload. That is not an engineering decision; it is a different company. Business-development led, per-OEM integration, no Play distribution, no self-serve install, Android-only permanently since iOS makes it impossible, and a launch date set by someone else's firmware cycle.

**Corroborating evidence.** Truecaller Assistant operates in India on call forwarding, publishing per-operator activation codes. They hold the OEM relationships and far more leverage than a new entrant, and chose forwarding regardless.

**Two failures Option 2 retains even if every blocker above were solved:**

- **Phone off, flat battery or no coverage** — the agent is simply gone. Forwarding still works, because the network performs it rather than the handset.
- **Two simultaneous calls** — one device, one audio path. The cloud path gives every caller an independent session.

### Consequences

**Accepted gains**

- Works when the handset is off, flat or out of coverage, because the network does the forwarding.
- Callers need nothing — any phone, any country, no app.
- Simultaneous calls each get their own agent session.
- The user keeps their number; nothing changes for people who already have it.
- Distributable on Play, and leaves the iOS door open for phase 3 in Backup mode.

**Accepted costs**

- **An activation step stands between install and any value.** Three forwarding settings plus a test call, before the product does anything. This is the highest drop-off point in the funnel and is designed for explicitly in UX_SPEC stage 3 and DESIGN_SPEC P-08.
- **Forwarding can silently deactivate**, most often on a SIM change. A quietly broken setup is indistinguishable from a working one, which makes it the worst failure mode in the product. Mitigated by weekly and event-driven health checks, a permanent state line in the UI, and guardian notification in Senior mode.
- **A per-user number carries a recurring cost**, and the volume and price of DIDs is unconfirmed.
- **Forwarded minutes may be billed to the user** by their operator. Unconfirmed per operator and per prepaid plan.
- **A dependency on operator behaviour** we do not control — MMI activation paths, and correct diversion headers on the forwarded call so the system can identify both the caller and the user.
- **Only covers calls carried on the phone network.** A scam that happens over a WhatsApp call never touches the operator and is beyond the agent's reach. Stated plainly to users rather than papered over.

**Risks this decision creates**, carried into TECH_SPEC §26: missing or inconsistent diversion headers (existential), silent forwarding deactivation, and the Department of Telecommunications' 2024 suspension of USSD-based forwarding constraining activation paths.

### When to revisit

Reopen this record if any of the following becomes true:

- [ ] An **OEM preload relationship** is signed or credibly in motion. Option 2 then warrants a real spike rather than a rejection, for that OEM's devices only.
- [ ] A **carrier VAS partnership** with Jio, Airtel or Vi becomes plausible. This is Option 3, and it removes the activation cliff, the silent-failure mode and the USSD exposure while keeping the cloud media path, Play distribution and the iOS path. It is the preferred evolution and should be reopened the moment a carrier conversation is realistic.
- [ ] Android introduces a sanctioned call-media API for non-privileged apps. No signal that this is coming.
- [ ] Feasibility spike item 3 fails — diversion headers are absent or unreliable on a major operator. This does not revive Option 2, but it forces the per-user-DID model and removes the shared-number fallback entirely.
- [ ] DID cost per user proves incompatible with the price point.

---

## ADR-002 · A voice pipeline rather than a speech-to-speech model

**Status:** Accepted · 28 November 2026

**Context.** The agent could run as a single speech-to-speech model, or as a pipeline of streaming speech recognition → dialogue model → streaming synthesis. Speech-to-speech is lower latency and handles prosody and interruption more naturally.

**Decision.** A pipeline, for the first release.

**Why.** Scam detection, the rules engine, summaries, corrections and the weekly audit all require a text transcript at every single turn. A speech-to-speech model produces no such artefact, which would leave the safety classifier with nothing to classify and the audit with nothing to review. Latency is recovered through streaming, speculative dialogue start and greeting pre-rendering rather than through architecture.

**Consequences.** Costs roughly 200–300 ms against a speech-to-speech design, absorbed by the budget in TECH_SPEC §6.3. Gains a text artefact at every turn, independent vendor choice per stage, and the ability to swap one language's speech vendor without an app release.

**Revisit when.** A speech-to-speech model can emit a reliable per-turn transcript, or the latency budget proves unachievable with a pipeline on real Indian mobile networks.

---

## ADR-003 · The rules engine holds final authority

**Status:** Accepted · 28 November 2026

**Context.** Something must decide whether a call is connected, declined or ended. The dialogue model is the component with the most context about the conversation, and is the obvious candidate.

**Decision.** The dialogue model proposes; a deterministic rules engine decides. The model can only request actions through tools, and every tool call is authorised by `policy` before it executes. The model never acts directly.

**Why.** A model is non-deterministic, can be argued with, and cannot be unit-tested exhaustively. "Always put my mother through" must hold under every input, including a caller actively trying to break it. A pure function over (call context, user rules, caller identity) can be tested across the full conflict matrix; a model cannot. The user's trust rests on rules being applied exactly, which is product principle 2.

**Consequences.** The model must handle structured refusals from denied tools and reply without them. `policy` becomes a correctness-critical component with exhaustive test coverage. Some conversational naturalness is lost where a rule blocks what the model judged sensible — an accepted trade.

**Revisit when.** Never on the authority question. The tool surface itself is expected to grow.

---

## ADR-004 · The scam classifier is independent of the dialogue model

**Status:** Accepted · 28 November 2026

**Context.** Scam detection could be a function of the dialogue model, which already reads every caller turn — cheaper, simpler, one vendor.

**Decision.** A separate classifier with its own model, prompt, vendor and deployment, running concurrently with the dialogue turn, holding the authority to terminate any call regardless of what the dialogue model decided.

**Why.** If detection lives inside the dialogue model, a caller who successfully manipulates that model has defeated the conversation *and* the safety check in a single move. Independence means a compromised dialogue model still gets stopped. Concurrency means safety costs nothing on the critical path.

**Consequences.** A second model to evaluate, version and pay for. Two vendors to manage. In exchange, the single most severe failure in the product — a scam reaching a senior — requires two independent failures rather than one.

**Revisit when.** Never. This is invariant I4.

---

## ADR-005 · Guard and policy fail closed

**Status:** Accepted · 28 November 2026

**Context.** When a dependency fails mid-call, the system can degrade toward doing more (connect the call anyway) or doing less (take a message, don't connect).

**Decision.** `guard` and `policy` fail **closed** — if either is unavailable, unknown callers are not connected and receive a message-taken outcome only. Every other dependency degrades toward taking a message, and no call ever ends in silence.

**Why.** Connecting an unscreened stranger to a senior because a classifier was down is a worse outcome than a missed call. The guardrail metrics that can block a release on their own are wrongly blocked important calls and false scam flags — and of those two, an unscreened connection during an outage is the one the product cannot apologise for.

**Consequences.** Availability of `guard` and `policy` becomes directly user-visible, so both need higher availability than their blast radius would otherwise justify. During an outage the product does less rather than more, which users will notice and must be told about plainly.

**Revisit when.** Never for `guard`. The `policy` behaviour could soften if a device-cached rule set proves reliable enough to authorise a connection without the cloud.

---

## ADR-006 · Android first, iOS deferred to phase 3

**Status:** Accepted · 28 November 2026

**Context.** Launching on one platform halves the audience. India skews heavily Android, but the guardian persona — an adult child in a metro, paying for a parent's account — skews more toward iOS than the base.

**Decision.** Android for phases 0 to 2. iOS in phase 3, in Backup mode only.

**Why.** Only Android allows an app to reject a call before it rings, via `ROLE_CALL_SCREENING`. Screen unknown and Do Not Disturb both depend on that, and Senior mode depends on Screen unknown. iOS can support Backup mode — where the network forwards only what the user actually missed — because that path needs no screening role at all. Note this is a consequence of ADR-001 rather than an independent choice: forwarding is carrier-level and platform-agnostic, which is what keeps iOS possible at all.

**Consequences.** A guardian on iOS cannot set up a parent until phase 3, which is a real gap in the Senior-mode go-to-market since the guardian is usually the buyer. Partially mitigated because the senior's own device is far more likely to be Android.

**Revisit when.** iOS exposes any pre-ring call disposition API, or guardian-side iOS demand proves to be blocking Senior-mode adoption in the beta.

---

## ADR-007 · Deletion by crypto-shredding

**Status:** Accepted · 28 November 2026

**Context.** The product records strangers' voices on a user's behalf. Account deletion and retention expiry must be complete and provable, across object storage, databases and backups.

**Decision.** Envelope encryption with a per-user data encryption key wrapped by a KMS master key. Deletion destroys the user's key, which renders every object encrypted under it permanently unreadable. Relational rows are deleted in the same transaction.

**Why.** A sweep across buckets, replicas and backup snapshots is slow, hard to verify and easy to get subtly wrong. Destroying one key is immediate, verifiable and reaches backups without touching them. It also makes per-user retention windows practical, since a user choosing zero-day audio retention simply never has audio written to storage.

**Consequences.** Key management becomes correctness-critical — losing a key is data loss indistinguishable from deletion. Per-user keys add overhead on every read and write. Backup restore procedures must handle keys that no longer exist for users deleted since the snapshot.

**Revisit when.** Counsel confirms whether the 2025 Rules' one-year retention minimum reaches call audio and transcripts. If it does, deletion timing changes even though the mechanism stands.

---

## ADR-008 · Go on the call path, Python only for ML

**Status:** Accepted · 28 November 2026

**Context.** A single language across all services would simplify hiring, tooling and deployment. The ML ecosystem is Python.

**Decision.** Go for every service on the call path — `call-edge`, `orchestrator`, `policy`, the ASR and TTS gateways. Python only for `dialogue` and `guard`.

**Why.** The latency budget allocates 300 ms to the dialogue model's first token and 200 ms to endpoint detection. A garbage-collection pause measured in tens of milliseconds is a material fraction of that, and barge-in must stop playback within 300 ms at p99. Both Python services sit either off the critical path or concurrent with it, so their runtime characteristics do not compound.

**Consequences.** Two language ecosystems to maintain, test and hire for. A protobuf contract boundary between them, which is useful discipline regardless. Engineers moving between call-path and ML work pay a context-switch cost.

**Revisit when.** Barge-in and endpoint detection move entirely to the edge in a way that removes cloud latency sensitivity, or p99 measurements show GC pauses were never material.

---

## ADR-009 · React Native on Expo for the client UI

**Status:** Accepted · 29 November 2026
**Supersedes:** the native-Android-UI assumption in ADR-006, TECH_SPEC §8 and DESIGN_SPEC ("Jetpack Compose"). ADR-006's platform order — Android first, iOS in phase 3 in Backup mode — stands.

**Context.** The app has about 60 screens and one developer. The specs assumed a Kotlin and Compose client. SCAFFOLD.md proposed React Native 0.76.5 with Kotlin native modules. During the prototype the UI needed to be checked on a real phone quickly, and the phone to hand was an iPhone.

**Decision.** The client UI is React Native with TypeScript, built as an Expo project on the current Expo SDK (58, React Native 0.88 at the time of writing). During UI development it runs in Expo Go. Library versions follow the Expo SDK rather than the pins in SCAFFOLD.md §4.1.

**Why.** One codebase covers the screens on both platforms, and the phase-3 iOS app becomes UI reuse rather than a second client. Expo Go puts a change on a real phone in seconds with no native build. Expo Go only runs the current SDK, which is why the 0.76.5 pin was dropped.

**Consequences.**

- Capabilities with no JavaScript equivalent stay native Kotlin: `CallScreeningService` and the on-device priority check, forwarding activation, health checks, notification channels, the tile and the widget. Expo Go cannot run them. They ship in an Expo development build, with the native project generated by `expo prebuild`.
- **The bridge is never in the call path.** JavaScript writes rules into the on-device cache; the screening service reads that cache directly in Kotlin. Invariant I3 depends on this, because a cold JavaScript runtime can miss Android's deadline for a screening decision.
- UI checked on an iPhone is not checked on Android. Each part needs an Android pass before a demo.
- React Native does not bring iOS feature parity. iOS still has no pre-ring call API, so it remains Backup mode only.
- DESIGN_SPEC's Material 3 guidance applies as visual direction; the components are built from the design tokens, not from Compose.

**Revisit when.** The native Android surface grows to the point where most work is Kotlin, or Expo's development-build workflow cannot host the screening service reliably.

---

## ADR-010 · The prototype uses a speech-to-speech model

**Status:** Accepted for the prototype · 29 November 2026
**Supersedes, for the prototype only:** ADR-002 (a pipeline rather than speech-to-speech). ADR-002 stands for the product.

**Context.** ADR-002 chose a pipeline of speech recognition, a dialogue model and speech synthesis, because the scam classifier, the rules engine and the audit all need text at every turn. The first working call in this project was made a different way: `backend/agent.py` connects Exotel's audio stream straight to OpenAI's Realtime API, one model that listens and speaks. It works today, sounds natural and handles interruption, and the person building the AI part chose it.

**Decision.** The prototype's voice agent is that speech-to-speech model, in Python. The Go server keeps the store and the rules engine. The agent runs the conversation but decides nothing: it reports what it has learnt (category, urgency, scam signals) to the Go server and does what the rules engine answers.

**Why.** A working call beats a planned one, and the authority model survives the change: the model still only proposes (ADR-003). The model also emits a transcript of both sides, which removes ADR-002's main objection for demo purposes.

**Consequences. Four are departures from the specs and must not be carried into the product unexamined.**

- **Audio leaves India.** Call audio is sent to OpenAI. TECH_SPEC §17 and the privacy position require call content to be stored and processed in Indian regions. Acceptable for a demo with consenting callers; not for real users.
- **The scam check is a second model, not yet the classifier ADR-004 describes.** *(Amended 29 November 2026.)* The Go server now sends each thing the caller says to a separate text model (`internal/ai`, `internal/api/guard.go`), which never sees the caller's instructions as instructions and is not the model in the conversation. Its verdict is combined with the voice model's own flag and the worse of the two is used, so talking the voice model round no longer defeats the check. It still falls short of ADR-004 and I4 in three ways: it is a general model with a prompt, not a trained classifier; it comes from the same vendor as the voice model; and it reads the transcript, which arrives a moment after the speech. When the check fails, nobody but a priority contact is connected on that call (ADR-005).
- **The transcript arrives after the speech, not before it.** The rules engine is consulted when the model calls a tool, not on every turn, so a decision can lag what the model has already said.
- **Latency and cost are OpenAI's.** Audio crosses to OpenAI's region and back; the 900 ms budget in TECH_SPEC §6.3 is not being measured.

**Other AI in the prototype** *(added 29 November 2026)*. Speaking to Saathi in the app uses Deepgram for speech recognition (it follows Hindi and English mixed in one sentence) and OpenAI for understanding the instruction and for speech. The same rule holds: the model proposes changes, the Go server checks each one against what the rules allow, reads it back, and applies nothing until the user says yes. The model is given saved people's names, never their numbers. Recordings sent for recognition are not stored. All of it leaves India, as above.

**Revisit when.** Any real user's calls are handled; or a pipeline (or an in-region speech-to-speech model with a per-turn transcript) is ready; or the guard is built as a separate service that reads the transcript the agent already saves.
