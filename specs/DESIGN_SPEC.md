# CallSaathi Design Spec

28 November 2026 · Neevesh Jain

Companion to [PRODUCT_SPEC.md](./PRODUCT_SPEC.md) and [UX_SPEC.md](./UX_SPEC.md). The product spec says what it does. The UX spec says what it is like. This document says what it looks like, what it is built from, and how every one of the 229 user stories is drawn.

It ends with **61 screen generation prompts** covering the product end to end, mobile first. If you are here to make screens, read *Design principles* and *Foundations*, then go straight to [Screen generation prompts](#screen-generation-prompts).

## Summary

CallSaathi's app is used for about forty seconds a day. The product happens on the phone network while the user is in a meeting, asleep, or in another city. A design that fills that app with features is designing for the wrong product.

So the app is a **state surface with a microphone**. Its job is to answer one question instantly — *is Saathi answering my calls?* — give one way to talk to the agent, and get out of the way. Everything else is review and recovery, reached only when something went wrong or the user is curious.

| Decision | Position |
| --- | --- |
| Visual direction | Near-monochrome, warm paper, one indigo accent, hairline borders, almost no elevation |
| Density | Low. Large type, generous spacing, one idea per screen |
| Hero element | The microphone on Home. It is the largest object in the product |
| Navigation | Four tabs: Home, Calls, Rules, You. No fifth tab, ever |
| Status language | Colour, icon and words together. Never colour alone |
| Senior mode | Not a separate app — the same tokens at a second scale, with navigation removed |
| Platform | Android, Jetpack Compose, Material 3 as a foundation but restrained: no tonal elevation stacks, no filled tonal buttons, no colour-flooded surfaces |
| Themes | Light and dark, both first-class. Dark is not an afterthought |

### Three design bets

1. **The state line is the product.** One line at the top of Home, always present, always honest: *Answering your calls* or *Not answering — tap to fix*. It is the only element that can never be scrolled away.
2. **The microphone replaces the menu.** Any frequent action is reachable by holding one button and speaking. Screens exist for the four things voice must not do: permissions, consent, payment, deletion.
3. **Calm is the brand.** This product tells people they were nearly defrauded. It cannot look urgent all the time, or the one urgent moment loses its meaning.

## Design principles

Seven rules that settle visual disputes. Higher wins.

1. **Answer before detail.** Every screen's first line is the answer. Supporting detail is below the fold or behind a tap.
2. **One primary action per screen.** If two things look equally important, neither is.
3. **Words over icons.** An icon never appears alone where a word would fit. Many users are reading their second script.
4. **State is never neutral.** There is no "unknown" visual. The product always says working or broken.
5. **Colour carries no meaning alone.** Every status is colour plus icon plus words, so the design survives low vision, dark rooms and cheap screens.
6. **Nothing moves without reason.** Motion confirms an action or shows a state change. There is no decorative animation anywhere.
7. **Senior mode is the same product.** Same words, same colours, same order — larger, slower, fewer. It is never a cut-down version.

## Foundations

### Colour

Four status roles plus one brand accent. The accent is indigo precisely so it can never be confused with the green, amber and red that carry meaning.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `paper` | `#FBFBF9` | `#0E0F12` | App background |
| `surface` | `#FFFFFF` | `#17181C` | Cards, sheets, rows |
| `surface-sunken` | `#F2F2EE` | `#1C1D22` | Input fields, audio scrubbers, empty wells |
| `ink` | `#141416` | `#F3F3F1` | Primary text |
| `ink-muted` | `#5B5D63` | `#A2A5AD` | Secondary text, timestamps |
| `ink-faint` | `#8A8D94` | `#71747C` | Placeholders, disabled |
| `hairline` | `#E3E3DE` | `#2A2C32` | All borders and dividers, 1dp |
| `accent` | `#4B47D6` | `#8E8BFF` | Microphone, primary buttons, focus ring, links |
| `accent-ink` | `#FFFFFF` | `#141416` | Text on accent |
| `accent-wash` | `#EEEDFC` | `#1E1D3A` | Selected rows, listening state halo |
| `ok` | `#0E7C5A` | `#4BD6A3` | Answering, forwarding healthy, task done |
| `ok-wash` | `#E4F3EC` | `#0E2A22` | OK badge background |
| `attention` | `#9A5B00` | `#F3B14E` | Forwarding broken, permission missing, tentative booking |
| `attention-wash` | `#FCF0DC` | `#2E2008` | Attention badge background |
| `danger` | `#B3261E` | `#FF6B5E` | Scam alert, blocked number, destructive action |
| `danger-wash` | `#FBE9E7` | `#33110F` | Scam card background |

Rules:

- Every pairing in the table meets 4.5:1 for body text and 3:1 for UI elements, in both themes.
- `danger` appears only for scam and destructive actions. A declined sales call is **not** red — it is `ink-muted`. Overusing red is the fastest way to make the scam alert invisible.
- No gradients, no coloured surfaces behind large areas. Washes are used for badges and single rows only.
- **"Sunken" inverts in dark mode.** In light, `surface-sunken` is darker than `paper` and a field reads as inset on fill alone. In dark it is *lighter* than both `paper` and `surface`, because a darker-than-background fill disappears on OLED and leaves the field with no edge. Every sunken element in dark mode therefore carries a 1dp `hairline` border; in light mode the border is optional.
- `paper` is warm, not neutral grey, in both themes. `#FBFBF9` is not `#F5F5F5`, and `#0E0F12` is not black. The warmth is most of the visual direction — losing it loses the product's character.

### Type

The product ships in five languages across four scripts, so the type system is chosen for metric consistency across them, not for Latin alone.

| Role | Family | Size / line (default) | Size / line (Senior) | Weight |
| --- | --- | --- | --- | --- |
| Display | Inter / Noto Sans `<script>` | 32 / 40 | 44 / 54 | 600 |
| Title | " | 24 / 32 | 32 / 42 | 600 |
| Headline | " | 20 / 28 | 28 / 38 | 600 |
| Body Large | " | 17 / 26 | 24 / 36 | 400 |
| Body | " | 15 / 22 | 20 / 30 | 400 |
| Label | " | 13 / 18 | 18 / 26 | 500 |
| Caption | " | 12 / 16 | 16 / 22 | 400 |

- **Latin:** Inter. **Devanagari:** Noto Sans Devanagari. **Tamil:** Noto Sans Tamil. **Bengali:** Noto Sans Bengali. All at matched optical sizes so a mixed-script line does not jump.
- Devanagari, Tamil and Bengali need more vertical room: line height is increased by 2dp at every step for those scripts, applied automatically by locale.
- Minimum size anywhere in the product: 12dp default, 16dp Senior. No 10dp captions.
- System font scaling is honoured to 200%. Every screen is tested at 200% with no clipping.
- Numbers use tabular figures in call logs, times and durations.

### Spacing, shape, elevation

| Token | Value | Senior |
| --- | --- | --- |
| Base unit | 4dp | 4dp |
| Scale | 4, 8, 12, 16, 24, 32, 48, 64 | same scale, containers step up one level |
| Screen padding | 20dp | 28dp |
| Card padding | 16dp | 24dp |
| Gap between cards | 12dp | 20dp |
| Radius: control | 8dp | 12dp |
| Radius: card, sheet | 16dp | 20dp |
| Radius: pill, chip | full | full |
| Touch target | 48 × 48dp minimum | 72 × 72dp minimum |
| Elevation | None. Separation by `hairline` and `surface` against `paper` | same |

The only elevated objects in the product are the bottom sheet (scrim `#000000` at 40%) and the microphone when listening. Everything else is flat with a 1dp border.

### Motion

| Purpose | Duration | Curve |
| --- | --- | --- |
| Micro (press, switch, chip) | 120ms | standard |
| Enter / exit (card, sheet, row) | 240ms | emphasised decelerate |
| State change (forwarding fixed, mode on) | 400ms | emphasised |
| Mic listening pulse | 1200ms loop | sine, 0.96→1.0 scale |
| Digest waveform | realtime, 60fps, 24 bars | — |

`prefers-reduced-motion` and the system animation scale are honoured: pulses become a static halo, transitions become cross-fades at 100ms. No motion is required to understand any state.

### Icons

- Single stroke weight, 2dp, 24dp grid, rounded joins. One set, no filled/outlined pairs.
- Icons never appear alone where a word fits. Bottom nav, status badges and alerts always pair icon with label.
- Fixed vocabulary: microphone, phone-incoming, phone-outgoing, shield, shield-alert, clock, person, people, bell, bell-off, calendar, check, x, chevron, play, pause, trash, undo.

### Senior scale

Senior mode is a theme, not a fork. The same components, with four substitutions applied globally:

| Property | Default | Senior |
| --- | --- | --- |
| Type scale | Default column above | Senior column above |
| Touch target | 48dp | 72dp |
| Elements per screen | Up to 7 | Up to 3 |
| Navigation | Bottom nav, 4 tabs | None. One screen, three buttons |
| Speech rate | 1.0× | 0.85× |
| Contrast | AA | AAA where achievable: `ink` on `paper` only, no `ink-muted` body text |

## Components

| Component | Purpose | States |
| --- | --- | --- |
| `StateLine` | The permanent honesty bar at the top of Home | ok · attention · danger · checking |
| `MicButton` | The hero. Hold or tap to talk | idle · listening · thinking · speaking · disabled (no permission) |
| `VoiceOverlay` | Full-screen sheet while the agent listens and replies | listening · thinking · speaking · confirming · error |
| `DigestCard` | The latest spoken summary with a player | unplayed · playing · played · queued (meeting) · none today |
| `CallCard` | One handled call | put-through · message · callback · declined · scam · degraded |
| `RuleCard` | One plain-language rule | active · paused · expired · needs-permission |
| `PersonRow` | A contact in People | priority · group-tagged · blocked · opted-out |
| `AlertSheet` | A scam alert, full-bleed | senior variant · guardian variant |
| `PermissionStep` | One permission, explained then requested | pending · granted · denied · denied-with-consequence |
| `ForwardingStrip` | Three-condition progress during setup and repair | idle · running · done · failed |
| `TaskCard` | A retry or booking in flight | scheduled · attempting · reached · failed · cancelled |
| `ApprovalCard` | A tentative booking awaiting a yes | awaiting · approved · declined · expired |
| `ConsentPanel` | Itemised data notice with per-item switches | — |
| `BigButton` | Senior-only, 72dp tall, icon + word | default · pressed |
| `UndoBar` | Every destructive or rule-creating action | 6s default, 12s Senior |

### `StateLine` specification

The single most important object in the app.

```
┌──────────────────────────────────────────────┐
│  ●  Answering your calls                     │   ok
└──────────────────────────────────────────────┘
┌──────────────────────────────────────────────┐
│  ▲  Not answering — tap to fix           ›   │   attention, tappable
└──────────────────────────────────────────────┘
```

- Height 44dp default, 64dp Senior. Full bleed, sits under the status bar, never scrolls.
- `ok`: dot in `ok`, text in `ink`, background `paper`. Quiet by design.
- `attention`: triangle icon in `attention`, text in `ink`, background `attention-wash`, whole bar tappable with a chevron.
- `checking`: dot pulses at 1200ms, text reads *Checking…*. Shown for at most 3 seconds, then resolves to ok or attention. There is no fourth, neutral state.

### `MicButton` specification

- Idle: 96dp circle, `accent` fill, `accent-ink` microphone glyph, no shadow. Label below in Label style: *Hold to talk*.
- Listening: scales to 112dp, `accent-wash` halo ring 24dp wide pulsing at 1200ms, live 24-bar waveform replacing the glyph.
- Thinking: halo stops, three dots cycle at 400ms.
- Speaking: waveform mirrors the agent's output; a *Stop* pill appears 16dp below.
- Disabled: `surface-sunken` fill, `ink-faint` glyph, label reads *Microphone permission needed — tap to grant*.
- Senior: 140dp, and the label reads *Press and ask* in Headline.

## Navigation

Four tabs. No more, in any release.

```
Home          Calls         Rules         You
(state,       (what it      (what it      (people, family,
 mic,          did)          was told)     settings, privacy)
 digest)
```

- **Home** is the default and the back-stop. Pressing back anywhere returns here.
- **Family** does not get a tab. For guardian accounts a `FamilyCard` pins to the top of Home, below the state line — because a guardian opens the app to check on their parent, not to browse.
- **Settings** lives inside You. It is the only place in the product with nested navigation, and it is two levels deep at most.
- Senior mode has no bottom nav and no back stack. One screen, three buttons, each opening one full-screen view with a single *Back* button 72dp tall.

## Screens

Fourteen screens are specified with layouts. The rest follow from components.

### Onboarding — the promise

One screen, one sentence, one button. No feature list, no carousel.

```
┌──────────────────────────────────────────────┐
│                                              │
│                                              │
│   Saathi answers your phone                  │  Display
│   when you can't.                            │
│                                              │
│   It asks who's calling and why, puts        │  Body Large, ink-muted
│   through what matters, and stops            │
│   scam calls.                                │
│                                              │
│                                              │
│   ┌────────────────────────────────────┐     │
│   │           Get started              │     │  accent, 56dp
│   └────────────────────────────────────┘     │
│                                              │
│   Free for 30 days, then ₹___ a month        │  Caption, ink-muted
│                                              │
└──────────────────────────────────────────────┘
```

Pricing appears **here**, before any permission is requested (US-ACC-1). A user must never spend five minutes on setup and then meet a price.

### Onboarding — permission step

One permission per screen. The explanation precedes the system dialog, always.

```
┌──────────────────────────────────────────────┐
│  ← Step 2 of 4                               │  Label, ink-muted
│  ●●○○                                        │  4 dots, accent/hairline
│                                              │
│   Let Saathi answer calls                    │  Title
│                                              │
│   This lets me pick up the calls you         │  Body Large
│   don't want to take. Without it, I can      │
│   still answer the ones you miss.            │
│                                              │
│   ┌────────────────────────────────────┐     │
│   │              Allow                 │     │  accent
│   └────────────────────────────────────┘     │
│   ┌────────────────────────────────────┐     │
│   │            Not now                 │     │  text button, ink-muted
│   └────────────────────────────────────┘     │
└──────────────────────────────────────────────┘
```

- *Not now* is a real, equal-weight option — never a greyed afterthought. Denial leads to a consequence screen naming exactly what stops working (US-ONB-6), then continues.
- The step indicator is four dots, not a percentage bar. Four feels finite; 25% feels like a form.

### Onboarding — forwarding

The cliff. The design job is to make three invisible network operations feel like three small, recoverable steps.

```
┌──────────────────────────────────────────────┐
│   Turning on call forwarding                 │  Title
│   On Jio · change                            │  Label, accent link
│                                              │
│   ┌──────────────────────────────────────┐   │
│   │ ✓  When you're busy          done    │   │  ok
│   │ ◉  When you don't answer     …       │   │  accent, running
│   │ ○  When you're unreachable           │   │  ink-faint, pending
│   └──────────────────────────────────────┘   │
│                                              │
│   Switch off Wi-Fi calling first.            │  Body, attention-wash card
│   Show me how ›                              │
│                                              │
└──────────────────────────────────────────────┘
```

Failure state replaces only the failed row:

```
│ ✕  When you don't answer      failed  ›  │   danger, tappable
│    Jio didn't accept the code.           │   Body, ink-muted
│    ┌──────────────┐ ┌──────────────────┐ │
│    │  Try again   │ │ Set it by hand › │ │
│    └──────────────┘ └──────────────────┘ │
```

*Set it by hand* opens a screen with the exact values to type, and a copy button per field (US-ONB-8). Never a link to a help article.

### Onboarding — the test call

The only screen in the product that asks the user to do nothing and wait.

```
┌──────────────────────────────────────────────┐
│                                              │
│            ◉ ◉ ◉                             │  pulsing, accent
│                                              │
│   Calling you now                            │  Title, centred
│                                              │
│   Your phone will ring. Decline it,          │  Body Large, centred
│   and I'll answer.                           │
│                                              │
└──────────────────────────────────────────────┘

                    ↓ on success

┌──────────────────────────────────────────────┐
│            ✓                                 │  ok, 64dp, 400ms scale-in
│   Forwarding is working                      │  Title
│   Strangers now reach me first when          │  Body Large
│   you can't pick up.                         │
│   ┌────────────────────────────────────┐     │
│   │           Teach me your rules      │     │
│   └────────────────────────────────────┘     │
└──────────────────────────────────────────────┘
```

Setup cannot complete without this (US-ONB-9). There is no skip.

### Home — default

Three elements. This is the whole app for most users, most days.

```
┌──────────────────────────────────────────────┐
│  ●  Answering your calls                     │  StateLine, fixed
├──────────────────────────────────────────────┤
│                                              │
│   1:00 pm                                    │  Label, ink-muted
│   ┌──────────────────────────────────────┐   │
│   │ Three calls.                         │   │  DigestCard
│   │ Rahul wants to meet at 7 pm.         │   │  Body Large, ink
│   │ Two sales calls declined.            │   │
│   │                                      │   │
│   │ ▶  ──────────────────────  0:27      │   │  player, surface-sunken
│   └──────────────────────────────────────┘   │
│                                              │
│                                              │
│                 ╭─────╮                      │
│                 │  ◉  │                      │  MicButton, 96dp
│                 ╰─────╯                      │
│               Hold to talk                   │  Label
│                                              │
├──────────────────────────────────────────────┤
│   Home      Calls      Rules      You        │
└──────────────────────────────────────────────┘
```

- The digest text is readable without playing it. Audio is the primary channel, but the screen never makes you listen to find out.
- An unplayed digest has a 3dp `accent` left edge. Once played, the edge goes.
- No greeting, no name, no date header, no streak, no stats. Nothing that rewards opening the app.

### Home — broken forwarding

The same screen with the truth at the top and the repair one tap away.

```
┌──────────────────────────────────────────────┐
│  ▲  Not answering — tap to fix           ›   │  attention-wash
├──────────────────────────────────────────────┤
│   ┌──────────────────────────────────────┐   │
│   │ ▲ Your new SIM turned off            │   │  attention
│   │   call forwarding.                   │   │  Body Large
│   │                                      │   │
│   │   Strangers are reaching you         │   │  Body, ink-muted
│   │   directly since 9:12 am.            │   │
│   │   ┌──────────────────────────────┐   │   │
│   │   │       Turn it back on        │   │   │  accent
│   │   └──────────────────────────────┘   │   │
│   └──────────────────────────────────────┘   │
```

The repair card sits **above** the digest, and the mic button is pushed below the fold. For a broken product there is one primary action and it is not talking.

### Voice overlay

The screen while the user speaks. Full-bleed, `paper`, no nav.

| State | Layout |
| --- | --- |
| Listening | Centred 112dp mic with waveform and halo. Live transcript in Headline, `ink-muted`, appearing word by word. *Tap to stop* below |
| Thinking | Mic shrinks to 96dp, three cycling dots, transcript freezes to `ink` |
| Speaking | Agent's words in Body Large `ink`, centred, as it speaks. A *Stop* pill |
| Confirming | The read-back in Headline, with two 56dp buttons: *Yes, do it* (accent) and *No, change it* |
| Error | *I didn't catch that.* One line, then the mic returns to listening automatically after 1.5s |

The read-back confirmation is a visual object, not just audio (US-SET-3). A user who misheard the read-back can read it.

### Calls

One card per call. Scannable without reading.

```
┌──────────────────────────────────────────────┐
│   Today                                      │  Label, sticky
│   ┌──────────────────────────────────────┐   │
│   │ Rahul Mehta            11:10 am      │   │  Headline / Caption
│   │ ✉ Message taken                      │   │  Label, ink-muted + icon
│   │ "Wants to meet at 7 pm"              │   │  Body, ink
│   │ ▶ 0:31    Call back    Put through   │   │  3 actions, text buttons
│   │                        next time     │   │
│   └──────────────────────────────────────┘   │
│   ┌──────────────────────────────────────┐   │
│   │ +91 98••• 4471        10:02 am       │   │
│   │ ✕ Declined — sales                   │   │  ink-muted. NOT red
│   │ "Pre-approved personal loan"         │   │
│   │ ▶ 0:12    Block    Put through       │   │
│   │                    next time         │   │
│   └──────────────────────────────────────┘   │
│   ┌──────────────────────────────────────┐   │
│   │ ⛊ Unknown number       2:30 pm       │   │  danger-wash card
│   │   Ended as a scam                    │   │  danger, Label
│   │   Claimed to be police, asked        │   │  Body, ink
│   │   for money                          │   │
│   │   ▶ 0:21   Report    This was real   │   │
│   └──────────────────────────────────────┘   │
└──────────────────────────────────────────────┘
```

- Outcome is stated in words with an icon, never by colour alone.
- Every card carries the correction action inline (*Put through next time*, *This was real*) so a correction never requires finding the call first (US-REC-9).
- *Put through next time* fires an `UndoBar` and creates a visible rule in one step.

### Rules

Plain-language cards. The user reads back what they said, in their own words.

```
┌──────────────────────────────────────────────┐
│   Your hours                                 │  Label, ink-muted
│   ┌──────────────────────────────────────┐   │
│   │ I'm at work 9 am to 5 pm      [ on ] │   │  Body Large + switch
│   │ Weekdays · said on 12 Mar            │   │  Caption, ink-muted
│   └──────────────────────────────────────┘   │
│   Who gets through                           │
│   ┌──────────────────────────────────────┐   │
│   │ Amma always rings            [ on ]  │   │
│   │ The plumber, today only      [ on ]  │   │
│   │ Expires at midnight                  │   │  Caption, attention
│   └──────────────────────────────────────┘   │
│   What I decline                             │
│   ┌──────────────────────────────────────┐   │
│   │ No loan or credit card calls [ on ]  │   │
│   └──────────────────────────────────────┘   │
└──────────────────────────────────────────────┘
```

- Every rule shows **its source and date** — *said on 12 Mar*, *from your calendar*, *suggested, you agreed* — so nothing feels like it appeared by itself (US-CTX-2).
- Expiring rules show their expiry in `attention`, not as a warning badge.
- Switching a rule off never deletes it. Deletion is a long-press with an `UndoBar`.

### People

```
│   Always get through            3 people     │
│   ┌──────────────────────────────────────┐   │
│   │ ◉ Amma                   Mother      │   │  PersonRow
│   │ ◉ Priya Sharma           Manager     │   │
│   └──────────────────────────────────────┘   │
│   Groups                                     │
│   │ Family 4 · Work 11 · Clients 6 · …   │   │  chips
│   Blocked                        2 numbers   │
```

Contact scope is restated at the bottom of this screen, always: *Saathi can see: your priority contacts only · change*. The user should never wonder how much of their phone book left the device (US-ONB-5).

### Family — guardian view

What a guardian sees is deliberately small. That restraint is the feature.

```
┌──────────────────────────────────────────────┐
│   ┌──────────────────────────────────────┐   │
│   │ Amma                      ● Protected│   │  FamilyCard
│   │ 14 calls screened this week          │   │  Body
│   │ 1 scam stopped on Tuesday            │   │  Body, danger text
│   │                                      │   │
│   │ Call Amma          See what I can see│   │
│   └──────────────────────────────────────┘   │
│                                              │
│   What I can see                             │  Label
│   ┌──────────────────────────────────────┐   │
│   │ ✓ Scam alerts, straight away         │   │
│   │ ✓ Daily counts of calls screened     │   │
│   │ ✕ Who called her                     │   │  ink-muted
│   │ ✕ What anyone said                   │   │
│   │ ✕ Her recordings or transcripts      │   │
│   │                                      │   │
│   │ Amma allowed this on 4 March.        │   │  Caption
│   │ She can end it at any time.          │   │
│   └──────────────────────────────────────┘   │
└──────────────────────────────────────────────┘
```

The "what I cannot see" list is shown with the same weight as what they can (US-FAM-9). A guardian who is clear about the boundary stops looking for a way around it.

### Senior — home

Three buttons. Nothing else on the screen, ever.

```
┌──────────────────────────────────────────────┐
│                                              │
│   ●  Saathi is answering                     │  StateLine, 64dp
│                                              │
│   ┌──────────────────────────────────────┐   │
│   │                                      │   │
│   │   ☏   Who called?                    │   │  BigButton, 96dp tall
│   │                                      │   │  Headline, 28dp
│   └──────────────────────────────────────┘   │
│   ┌──────────────────────────────────────┐   │
│   │                                      │   │
│   │   ⃠   Don't disturb                   │   │
│   │                                      │   │
│   └──────────────────────────────────────┘   │
│   ┌──────────────────────────────────────┐   │
│   │                                      │   │
│   │   ♥   Call family                    │   │
│   │                                      │   │
│   └──────────────────────────────────────┘   │
│                                              │
└──────────────────────────────────────────────┘
```

No bottom nav, no settings gear, no notification bell, no scroll. If it does not fit, it does not belong on this screen.

### Senior — scam alert

Full-screen, takes over whatever is showing. The most carefully written screen in the product.

```
┌──────────────────────────────────────────────┐
│                                              │
│   ✓                                          │  ok, 72dp — NOT a warning icon
│                                              │
│   A caller pretending to be                  │  Display, 44dp
│   the police was stopped.                    │
│                                              │
│   You need not do anything.                  │  Title, ok
│   Rohan has been told.                       │
│                                              │
│                                              │
│   ┌──────────────────────────────────────┐   │
│   │   ▶   Hear this again                │   │  BigButton, 96dp
│   └──────────────────────────────────────┘   │
│   ┌──────────────────────────────────────┐   │
│   │   ☏   Call Rohan                     │   │
│   └──────────────────────────────────────┘   │
│                                              │
└──────────────────────────────────────────────┘
```

Four decisions, each deliberate:

- **The icon is a tick, not a warning triangle.** The event being reported is a success. The threat is already over.
- **The card is not red.** `surface` on `paper`, with `ok` accents. Red would frighten someone who is in no danger.
- **There is no decision to make.** No *Block this number*, no *Was this a scam?*. The block already happened (US-SCM-17).
- **Calling the child is the second button,** because reassurance is what she will want next.

### Guardian — scam alert

The same event, drawn for a different nervous system. The guardian *should* feel urgency; they can act.

```
┌──────────────────────────────────────────────┐
│  ⛊  Scam call stopped                        │  danger-wash header
│  Amma · Tuesday, 2:30 pm                     │
├──────────────────────────────────────────────┤
│   A caller told Amma's assistant he was      │  Body Large
│   from the police and asked for money.       │
│   The call was ended. It is likely a scam.   │
│                                              │
│   She was not connected and has been told    │  Body, ok
│   she need do nothing.                       │
│                                              │
│   ┌────────────────────┐ ┌─────────────────┐ │
│   │    Call Amma       │ │  ▶ Hear it      │ │  accent / outline
│   └────────────────────┘ └─────────────────┘ │
│   ┌──────────────────────────────────────┐   │
│   │   Report on Sanchar Saathi       ›   │   │  outline
│   └──────────────────────────────────────┘   │
└──────────────────────────────────────────────┘
```

*Call Amma* is the primary action and it rings her phone directly in every mode (US-FAM-5). The gap between alarm and reassurance is one tap.

### Put-through call screen

The user has three seconds to decide, while their phone is at their ear.

```
┌──────────────────────────────────────────────┐
│              CallSaathi                      │  Label
│                                              │
│              Vikram                          │  Display
│              your cousin                     │  Headline, ink-muted
│                                              │
│   ┌──────────────────────────────────────┐   │
│   │ Says it's urgent — your uncle is     │   │  Body Large, attention-wash
│   │ in hospital                          │   │
│   └──────────────────────────────────────┘   │
│                                              │
│      ╭────────╮            ╭────────╮        │
│      │ Answer │            │Message │        │  72dp, ok / outline
│      ╰────────╯            ╰────────╯        │
└──────────────────────────────────────────────┘
```

Two lines of context before the user commits. The reason sits in `attention-wash` only when the caller claimed urgency — otherwise it is plain `surface`.

## Notification design

Four levels, four distinct treatments. A user who learns the difference by sound alone is the goal.

| Level | Channel | Sound & haptic | Layout |
| --- | --- | --- | --- |
| 1 · Scam | Own channel, bypasses silent and DND | Distinct two-tone chime, long double haptic | Full-bleed `danger-wash` header, claim and ask in two lines, *Call Amma* and *Hear it* as actions |
| 2 · Urgent nudge | Own channel, high importance | Standard alert, single haptic. Vibration only during calendar meetings | One line, `attention` icon, actions: *Connect*, *Message* |
| 3 · Digest | Default channel | Soft chime, no haptic. Silent during meetings and on silent | Expandable: collapsed is the first line, expanded shows all items and a play button |
| 4 · Log | No notification | — | Appears in Calls only |

Rules:

- The scam channel is the only one the user cannot mute from inside the app. Android's own channel settings remain available, with a warning when they turn it off.
- Digest notifications are replaced, never stacked. There is at most one digest notification at a time.
- Every notification with a voice action shows the words of the action, not just a mic icon.

## State catalogue

Every screen implements all six. A missing empty state is a design bug, not a polish item.

| State | Treatment | Example |
| --- | --- | --- |
| Empty, first run | One sentence in Body Large `ink-muted` and one action. Never an illustration | *No calls handled yet. Try the demo call.* |
| Empty, normal | A quiet line. No action | *Nothing yet today. I'll tell you when someone calls.* |
| Loading | Skeleton rows at `surface-sunken`, no spinner, 300ms minimum to avoid flashing | Calls list |
| Error, recoverable | `attention` card in place, plain cause, one retry action | *Jio didn't accept the code.* |
| Offline | A `attention` strip under the state line: *No connection — I'll text you anything urgent* | Any screen |
| Degraded | The call card is badged *Handled by voicemail — the service was down* | Call card |

## Accessibility redlines

| Requirement | Implementation |
| --- | --- |
| TalkBack | Every control labelled with its visible words. The `StateLine` is a live region. Digest text is readable before playback |
| Font scaling | 200% supported on every screen; layouts reflow to single column, never clip |
| Colour | No status conveyed by hue alone; every badge has an icon and a word |
| Contrast | 4.5:1 body, 3:1 UI in both themes. Senior mode targets 7:1 and drops `ink-muted` body text |
| Touch | 48dp minimum, 72dp in Senior, 8dp minimum gap between adjacent targets |
| Motion | Full `prefers-reduced-motion` support; no meaning carried by animation |
| Audio | Every spoken output has its text on screen; every alert vibrates as well as sounds |
| Captions | The voice overlay shows a live transcript, which doubles as captioning for hard-of-hearing users |

## Design specs by user story

All 229 stories. **Surface** names where it is drawn — *Voice* means there is no screen and the design work is conversational. **Treatment** is the specific design decision. **States** lists what must be drawn beyond the happy path.

### E1 · Onboarding and activation

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-ONB-1 | Promise screen | One sentence Display + three-line Body Large. No carousel, no feature grid | — |
| US-ONB-2 | Verify | Single 6-box OTP field, auto-advance, auto-read where permitted; *Resend* appears at 30s as a countdown | entering · wrong code · expired · resend cooling |
| US-ONB-3 | Language | 5 full-width 72dp rows, each in its own script, with a speaker icon to hear it | — |
| US-ONB-4 | `PermissionStep` | Explanation screen *precedes* the system dialog. One permission per screen, 4-dot indicator | pending · granted · denied |
| US-ONB-5 | Contact scope | Three radio rows with a one-line consequence under each; *Priority only* is listed first | — |
| US-ONB-6 | Consequence screen | `attention` card naming exactly what stops. *Continue anyway* is primary, *Grant it* secondary | per-permission copy |
| US-ONB-7 | `ForwardingStrip` | Three conditions as rows, one confirmed tap each, operator shown with a change link | idle · running · done · failed |
| US-ONB-8 | Manual fallback | Exact values with per-field copy buttons; retries only the failed condition | — |
| US-ONB-9 | Test call | Pulsing dots, one instruction, then a 400ms tick scale-in. No skip control exists | calling · success · no-forward · timeout |
| US-ONB-10 | Demo call | A *Hear what callers hear* card; replayable forever from Settings | — |
| US-ONB-11 | Name | The agent plays the name back as an audio chip with *Sounds right* / *Try again* | — |
| US-ONB-12 | Resume | Reopening lands on the next incomplete step with a one-line recap strip above it | — |
| US-ONB-13 | SIM picker | Two rows with operator and last four digits; the unverified SIM is badged *not protected* | one SIM · two SIMs · unverified |
| US-ONB-14 | Age | A single confirm row inside the consent panel, not a separate screen | declined → exit screen |

### E2 · Voice setup and rules management

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-SET-1 | Voice overlay | Every rule creatable from the overlay; no rule-creation form exists anywhere | — |
| US-SET-2 | Voice overlay → confirm | Multi-rule read-back renders as a numbered list of 3 cards, confirmed in one action | 1 rule · many rules |
| US-SET-3 | Confirm state | Read-back is on screen as well as spoken, with *Yes, do it* / *No, change it* | — |
| US-SET-4 | Disambiguation | Up to 4 contact rows with photo and number; exactly one question, never two | 2 matches · 4+ matches |
| US-SET-5 | Voice + Rules tab | "What are my rules?" plays grouped audio and opens the Rules tab scrolled to top | — |
| US-SET-6 | `RuleCard` | Add, pause, remove and query all by voice; the card animates in with an `UndoBar` | active · paused |
| US-SET-7 | Rules tab | Plain-language card with switch and source line; wording identical to the spoken rule | active · paused · expired · needs-permission |
| US-SET-8 | Voice, call-in | No screen. The user hears the same agent; app shows *Changed from a call* in the rule source | — |
| US-SET-9 | PIN | Spoken PIN over the line; in-app a 4-box field for setting and changing it | set · verify · wrong · locked |
| US-SET-10 | Home, shortcut | Long-press app icon → *Talk to Saathi*; home-screen shortcut opens the overlay directly | — |
| US-SET-11 | `StateLine` | Weekly health check drives the bar; no separate "health" screen exists | ok · attention · checking |
| US-SET-12 | Rules tab | Conflicting rules show a *most specific wins* note on the overridden card at creation | — |

### E3 · Call screening

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-SCR-1 | Voice | No screen. Latency is the design: answer under 1s | — |
| US-SCR-2 | Voice | Greeting under 5s; the written greeting is shown in Settings so the user can read what callers hear | — |
| US-SCR-3 | Voice | Language switch by the second turn; the call card badges the language used | — |
| US-SCR-4 | Voice | Two follow-ups maximum; the call card shows turn count in the detail view | — |
| US-SCR-5 | `CallCard` | Exactly one outcome label per card, with icon and words | 5 outcomes + degraded |
| US-SCR-6 | Voice | Fixed line, tested per language | — |
| US-SCR-7 | Voice | No screen. Red-team governed | — |
| US-SCR-8 | `CallCard` + nudge | Delivery cards carry a *Delivery* chip and a one-tap *Call them back* | — |
| US-SCR-9 | `CallCard` | Declined-sales cards are `ink-muted`, never red; they collapse into a single *2 sales calls declined* row | single · grouped |
| US-SCR-10 | `RuleCard` | An active interest shows as a rule with a visible end date and a countdown in `attention` near expiry | active · expiring · expired |
| US-SCR-11 | `CallCard` | Degraded badge: *Handled by voicemail — the service was down* | — |
| US-SCR-12 | `CallCard` | Robocall cards show a 20s clip and a *Recorded call* chip, no actions beyond block | — |
| US-SCR-13 | `CallCard` | *No purpose given*; three in a day collapse into one row with a count and a block action | single · repeated |
| US-SCR-14 | Calls list | Simultaneous calls appear as two cards with the same timestamp, no special treatment | — |
| US-SCR-15 | `CallCard` | Badged *You were unreachable*, so the user understands why it was not put through | — |
| US-SCR-16 | `CallCard` | *Put through next time* inline on every card; fires `UndoBar` and creates a visible rule | — |

### E4 · Priority contacts

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-PRI-1 | Voice → People | Added by voice with one confirmation; the new `PersonRow` highlights in `accent-wash` for 2s | — |
| US-PRI-2 | People | Each priority row reads *Rings in every mode* under the name. No per-mode toggles exist | — |
| US-PRI-3 | — | No UI. Enforced on device, verified by test | — |
| US-PRI-4 | Nudge | Missed-priority nudge is Level 2; a second call in 5 minutes escalates sound and repeats the haptic | first · escalated |
| US-PRI-5 | `PersonRow` | Shows *2 numbers* when a contact has several, so the user knows both are covered | — |
| US-PRI-6 | `CallCard` + nudge | Badged *Said they were Amma — number not recognised*, in `attention` | — |
| US-PRI-7 | `RuleCard` | Temporary priority shows *Expires at midnight* in `attention` and self-removes with a toast | active · expiring · expired |
| US-PRI-8 | Settings | A single row: *Let important calls ring on silent*, with the system permission behind it | granted · denied |
| US-PRI-9 | Voice + People | "Who's on my important list?" reads back and opens People | — |

### E5 · Do Not Disturb

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-DND-1 | Tile, widget, voice | Quick-settings tile shows remaining time on its label; widget is a single 72dp pill | off · on · ending soon |
| US-DND-2 | DND sheet | Bottom sheet with end time and the list of who still gets through, before *Start* | — |
| US-DND-3 | `StateLine` | State line becomes *Quiet until 5 pm · Amma and 2 others can reach you* | — |
| US-DND-4 | Voice | No screen | — |
| US-DND-5 | Put-through screen | The urgent reason is shown in `attention-wash` above the Answer button | — |
| US-DND-6 | `CallCard` | *Not urgent* action on the card; a toast confirms the 30-day override removal | — |
| US-DND-7 | Nudge | *Called three times in 10 minutes* appears as the nudge's reason line | — |
| US-DND-8 | DND sheet | End time is a required field; presets 1h / 2h / until 5pm / 12h. No "until I turn it off" | — |
| US-DND-9 | Digest | A DND-end digest, badged *While you were quiet* | — |
| US-DND-10 | Persistent notification | Ongoing notification with remaining time and an *End now* action | — |
| US-DND-11 | Digest | Queued digests show *Held during your meeting* when they arrive | queued · released |

### E6 · Scam protection

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-SCM-1 | — | No UI. Mode behaviour | — |
| US-SCM-2 | Call detail | Per-turn verdicts are never shown to the user. Internal only | — |
| US-SCM-3 | `CallCard` | Two visual tiers: *Ended as a scam* (`danger-wash` card) and *Suspicious — not connected* (`attention` border only) | likely · suspicious |
| US-SCM-4 | Voice | No screen | — |
| US-SCM-5 | `AlertSheet` | Claim and ask as two separate lines, so the user can judge rather than trust | — |
| US-SCM-6 | Guardian alert | Level 1 notification plus the guardian `AlertSheet` | push · sms-fallback |
| US-SCM-7 | — | No UI. Red-team governed | — |
| US-SCM-8 | People → Blocked | Blocked row shows *Blocked until 12 April* with an unblock action | — |
| US-SCM-9 | `AlertSheet` | *Report on Sanchar Saathi* as a full-width outline button; the hand-off screen shows the pre-filled fields before leaving the app | ready · submitted |
| US-SCM-10 | `CallCard` | *This was real* inline; confirmation sheet explains the number will be allowed and the case reviewed | — |
| US-SCM-11 | `CallCard` | Badged *Claimed to be family — not connected*, with *Ring their saved number* as the action | — |
| US-SCM-12 | Call detail | Guarded put-through calls are badged *I stayed on the line* | guarded · interrupted |
| US-SCM-13 | Family daily summary | Suspicious calls listed as counts with claims, never transcripts | — |
| US-SCM-14 | — | No UI. Launch gate | — |
| US-SCM-15 | — | No UI. Release process | — |
| US-SCM-16 | `CallCard` | Badged *Asked them to call through their published number*, `attention` not `danger` | — |
| US-SCM-17 | Senior `AlertSheet` | Tick icon, no red, no decision. Two big buttons: *Hear this again*, *Call Rohan* | — |

### E7 · Message taking

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-MSG-1 | Voice | No screen | — |
| US-MSG-2 | Call detail | Four labelled fields: who, message, when, callback number. Missing fields are omitted, never shown empty | — |
| US-MSG-3 | Voice | No screen | — |
| US-MSG-4 | `CallCard` | Gist in Body `ink`, transcript behind *See transcript*, audio inline as a player | — |
| US-MSG-5 | Call detail | Summary in the user's language, with an *Original (Tamil)* tab holding transcript and audio | — |
| US-MSG-6 | — | No UI | — |
| US-MSG-7 | `CallCard` + voice | Three inline actions: *Call back*, *Reply*, *Remind me* | — |
| US-MSG-8 | Call detail | Uncertain words rendered with a dotted underline and a tooltip: *I may have misheard this* | certain · uncertain |
| US-MSG-9 | Calls tab | Search field appears at the top of Calls once 20 calls exist, not before | — |
| US-MSG-10 | `CallCard` | Badged *Audio not kept — the caller objected* | — |

### E8 · Custom messages by relationship

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-REL-1 | Voice → Rules | Created by voice; the card quotes the exact message in quotation marks | — |
| US-REL-2 | People | Group chips under each person; tagging is by voice or a long-press menu | — |
| US-REL-3 | — | No UI. Number matching only | — |
| US-REL-4 | `RuleCard` | Expiry shown on the card; expired rules move to a collapsed *Expired* section, not deleted | active · expired |
| US-REL-5 | `RuleCard` | The overridden rule shows a *More specific rule applies* note | — |
| US-REL-6 | Voice overlay | Refusal state: *I won't store a code or password in a message*, with the reason | — |
| US-REL-7 | Voice | "What will you tell my clients?" plays the stored rule verbatim and opens the card | — |
| US-REL-8 | `CallCard` | Replies after a custom message are badged *Replied to your message* | — |

### E9 · Personal context

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-CTX-1 | You → What Saathi knows | A plain list of facts, one per row, nothing grouped or scored | — |
| US-CTX-2 | Fact row | Source line under every fact: *you said* · *from your calendar* · *noticed, you agreed* | three sources |
| US-CTX-3 | Suggestion card | An `attention`-bordered card with the observation and *Yes, do that* / *No* | pending · accepted · declined |
| US-CTX-4 | `RuleCard` | Interest shown with a date and a countdown chip near expiry | active · expiring · closed |
| US-CTX-5 | Fact row | Expected calls show as a card that disappears with a toast when matched | waiting · matched · expired |
| US-CTX-6 | Fact row | Routines show their hours; conflicts with the calendar are flagged in `attention` | — |
| US-CTX-7 | — | No UI. Red-team governed | — |
| US-CTX-8 | Fact row | Swipe to delete with an `UndoBar`; voice deletion shows the same toast | — |
| US-CTX-9 | — | No UI. Audit governed | — |
| US-CTX-10 | `CallCard` | A context-allowed call later ended as a scam is badged *You expected this call — it asked for an OTP* | — |

### E10 · Senior mode

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-SEN-1 | Senior theme | One command flips the whole theme: scale, nav removal, speech rate, strict checks | — |
| US-SEN-2 | — | No UI. Mode behaviour | — |
| US-SEN-3 | Consent screen | Full-screen, one question, two 96dp buttons, recorded aloud. No scrolling legal text | asking · recorded · withdrawn |
| US-SEN-4 | Guardian Family | The *What I can see* panel lists exclusions with equal weight | — |
| US-SEN-5 | Guardian Family | Linked people as rows; a fourth attempt shows a spoken and written reason | 1–3 linked · refused |
| US-SEN-6 | Senior theme | 0.85× speech, Senior type scale, one item per screen, *Say it again* always available | — |
| US-SEN-7 | Senior → Who called | Full-screen list, one call per 96dp row, newest first, with a play button per row | has calls · none today |
| US-SEN-8 | Senior → Who called | Scheduled playback after a chime; times set by voice or by the guardian | — |
| US-SEN-9 | Senior announce | A full-screen announce card with *Put them through* / *Not now* and *Always let them through* | — |
| US-SEN-10 | Senior notice | Every remote change appears as a spoken notice plus a full-screen card she dismisses | — |
| US-SEN-11 | Senior notice | The 90-day reminder is the same card pattern, replayable from *Who called* | — |
| US-SEN-12 | Senior home | Three 96dp buttons, no nav, no scroll, no settings | — |
| US-SEN-13 | Senior notice | *End this arrangement* is reachable by voice and from the consent card; it does not need the child | — |
| US-SEN-14 | Senior theme | Senior language is independent of the guardian's; set during her own consent flow | — |

### E11 · Family guardian

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-FAM-1 | Guardian Family | *Protect a parent* is the only action in an empty Family view | empty · inviting · linked |
| US-FAM-2 | Guardian Family | A live step strip mirroring her setup: 4 dots and the current step's words. No call content | waiting · in progress · done · stalled |
| US-FAM-3 | Level 1 notification | Own channel, bypasses silent, distinct chime and double haptic | — |
| US-FAM-4 | Guardian `AlertSheet` | Claim and ask in two lines; a visible line stating what is *not* included | — |
| US-FAM-5 | Guardian `AlertSheet` | *Call Amma* as the primary 56dp accent button, first in the tab order | — |
| US-FAM-6 | Daily summary | Counts and flags only, as a 3-line notification expanding to a card | has flags · quiet day |
| US-FAM-7 | Guardian Family | Remote rule editing uses the same `RuleCard`, with a banner: *She will be told about this change* | — |
| US-FAM-8 | Guardian Family | Her `StateLine` is mirrored in the FamilyCard: *Protected* or *Not answering since Tuesday* | — |
| US-FAM-9 | Guardian Family | The can/cannot-see panel is permanent, not behind a link | — |
| US-FAM-10 | Guardian `AlertSheet` | Pre-filled report hand-off; after filing, the senior sees a notice card | — |
| US-FAM-11 | Guardian Family | On withdrawal the card becomes *Amma ended this on 4 June*. No appeal, no re-request button | linked · ended |

### E12 · Retry calling

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-RTY-1 | Voice → `TaskCard` | Created by voice; the card states mode, person, message and stop time | message mode · connect mode |
| US-RTY-2 | Disambiguation | Contact rows with numbers; no call is placed until one is chosen | — |
| US-RTY-3 | `TaskCard` | Attempts as a row of dots, filled as they happen, with the next attempt time in words | scheduled · attempting · exhausted |
| US-RTY-4 | `TaskCard` | Quiet hours shown as *Paused until 8 am* in `ink-muted` | — |
| US-RTY-5 | — | No UI. Opening line | — |
| US-RTY-6 | `TaskCard` | Wrong-person outcome badged *Someone else answered — I didn't pass the message on* | — |
| US-RTY-7 | Nudge | Reply arrives as a Level 2 nudge quoting them, with *Reply* and *Done* | — |
| US-RTY-8 | Put-through screen | Connect mode uses the same incoming-call screen, labelled *Priya is holding* | — |
| US-RTY-9 | `TaskCard` | Each stop reason stated in words on the card, never just *Ended* | 4 stop reasons |
| US-RTY-10 | `PersonRow` | Opted-out people carry a permanent chip: *Asked not to be called by Saathi* | — |
| US-RTY-11 | New task | At the limit, creation is refused with the count: *You have 5 tasks running* | under limit · at limit |
| US-RTY-12 | — | No UI. Policy and review | — |
| US-RTY-13 | Voice + `TaskCard` | "Did you reach Priya?" plays attempts and next time, and opens the card | — |
| US-RTY-14 | `TaskCard` | Voicemail attempts badged *Went to voicemail — I left nothing* | — |
| US-RTY-15 | `TaskCard` | A *Send her a text first* action on the confirmation card, composing in the user's own SMS app | — |
| US-RTY-16 | `TaskCard` | *Stop* on every card, voice or tap, with an `UndoBar` | — |

### E13 · Appointments and tasks

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-APT-1 | `RuleCard` | Booking rules as cards quoting the user's sentence, with the window shown as a time strip | — |
| US-APT-2 | — | No UI. Calendar read | — |
| US-APT-3 | — | No UI. Red-team governed | — |
| US-APT-4 | `ApprovalCard` | Level 2 nudge plus a card with *Approve* / *Decline*, showing name, number, purpose, time | awaiting · approved · declined · expired |
| US-APT-5 | `ApprovalCard` | On approval, the card collapses into a calendar row with a tick | — |
| US-APT-6 | `ApprovalCard` | Changes arrive as a new card quoting the old time and the new | moved · cancelled |
| US-APT-7 | Voice confirm | Read-back renders as five labelled chips: place, service, day, window, flexibility | — |
| US-APT-8 | `TaskCard` | Outbound booking shown as a task with the business name and *Calling now* | — |
| US-APT-9 | `TaskCard` | Failure shows the options it was offered as selectable rows, so the user can choose and retry | — |
| US-APT-10 | — | No UI. Red-team governed | — |
| US-APT-11 | `TaskCard` | Menu navigation shown as *Working through their menu* while in progress | — |
| US-APT-12 | `ApprovalCard` | Result card carries any instruction verbatim: *Come ten minutes early* | — |
| US-TSK-1 | Digest | Suggested reminders appear at position 5 in the digest, as a card with a proposed time | — |
| US-TSK-2 | Reminder card | *Save* / *Change* / *No*; nothing is saved by silence | suggested · saved · dismissed |
| US-TSK-3 | Nudge | Spoken reminder with *Later* and *Done* as both voice and notification actions | due · snoozed · done |

### E14 · Languages

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-LNG-1 | `CallCard` | A language chip on each card, in that language's own script | — |
| US-LNG-2 | — | No UI | — |
| US-LNG-3 | Settings | Two separate rows: *I speak* and *Callers may speak*, never one combined setting | — |
| US-LNG-4 | All numerals | Tabular figures; lakh and crore formatting by locale; phone numbers grouped as `98••• 4471` | — |
| US-LNG-5 | — | No UI. Native authoring | — |
| US-LNG-6 | — | No UI. Launch gate | — |
| US-LNG-7 | `CallCard` | Badged *Language not supported — recorded for you*, with the audio and no transcript | — |
| US-LNG-8 | Settings | Voice picker as rows with a play button each, labelled by the words callers hear | — |

### E15 · Summaries and nudges

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-SUM-1 | `DigestCard` | No empty digest is ever rendered; Home falls back to the empty line | has digest · none today |
| US-SUM-2 | `DigestCard` | Duration shown next to the play button, so 30s is visibly a commitment of 30s | — |
| US-SUM-3 | `DigestCard` | Tap-to-play; headphone auto-play is a Settings row, off by default | unplayed · playing · played |
| US-SUM-4 | Level 2 notification | Six nudge types, each with its own icon and reason line | 6 types |
| US-SUM-5 | Notification | Grouped nudges collapse into *3 things happened*, expanding to a list | single · grouped |
| US-SUM-6 | `DigestCard` | Fixed order rendered as the reading order; scam items always first with a `danger` left edge | — |
| US-SUM-7 | `DigestCard` | Five inline actions appear under the digest after playback: call back, reply, remind, block, put through | — |
| US-SUM-8 | Voice | "What did I miss?" produces an on-demand digest card marked *On demand* | — |
| US-SUM-9 | `DigestCard` | Held digests badged *Held during your meeting* with the original time | queued · released |
| US-SUM-10 | `DigestCard` | Full text always present above the player. Audio is never the only form | — |
| US-SUM-11 | `DigestCard` | Uncertain items carry the dotted underline and the spoken caveat | — |
| US-SUM-12 | SMS | Plain-text SMS digest, no links, under 2 segments | — |
| US-SUM-13 | Settings | Digest rhythm as a row showing the current schedule in the user's own words | — |
| US-SUM-14 | `DigestCard` | The last three digests are kept on Home behind a *Earlier today* disclosure | — |

### E16 · The caller's experience

Twelve stories with almost no screen. The design work here is tone, timing and audio — which makes them the easiest to leave unspecified and the most damaging to get wrong.

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-CLR-1 | Voice | Greeting under 5s. The user can read the exact greeting in Settings | — |
| US-CLR-2 | Voice | Two follow-ups maximum, 3-minute hard cap | — |
| US-CLR-3 | Voice | Barge-in under 300ms; the agent stops mid-word, not mid-sentence | — |
| US-CLR-4 | Voice | *Yes, I can hear you*, said once | — |
| US-CLR-5 | Voice | Prompts at 3s and 6s, then a polite close | — |
| US-CLR-6 | Voice | After two mishearings, ask for the one missing item only | — |
| US-CLR-7 | Voice | 25s hold cap, with a reassurance line at 12s | — |
| US-CLR-8 | Voice | Every ending states the next step, including service failure | 5 outcomes + failure |
| US-CLR-9 | Voice | Neutral exit line. No accusation, in any tier | — |
| US-CLR-10 | Voice | One warning, then end | — |
| US-CLR-11 | Voice → `PersonRow` | Spoken opt-out, enforced permanently; shown to the user as a chip on that person | — |
| US-CLR-12 | Voice → `CallCard` | Objection honoured in-call; the user's card says *Audio not kept* | — |

### E17 · Privacy, consent and control

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-PRV-1 | `ConsentPanel` | Itemised rows: what, why, how long. No wall of text, no scroll-to-accept | — |
| US-PRV-2 | `ConsentPanel` | Four independent switches; product improvement is off and visibly off | — |
| US-PRV-3 | Settings | Retention as four chips: 0, 7, 30, 90 days, with a one-line consequence under the choice | — |
| US-PRV-4 | `CallCard` | *Delete this call* on every card with an `UndoBar`; voice deletion shows the same bar | — |
| US-PRV-5 | Settings | Withdrawal sits in the same row as the grant, same size, same weight | — |
| US-PRV-6 | Settings | *Export my data* as a plain row; result delivered as a file with a progress state | idle · preparing · ready |
| US-PRV-7 | Delete account | Full-screen consequence list before confirmation; typed confirmation, not a checkbox | — |
| US-PRV-8 | `ConsentPanel` | A permanent line: *No one at CallSaathi hears your calls without your say* | — |
| US-PRV-9 | Senior notice | 90-day reminder card, spoken and replayable | — |
| US-PRV-10 | Settings | Choosing 0 days shows exactly what is lost before confirming | — |
| US-PRV-11 | `StateLine` → verify | SIM change forces re-verification with an explanatory screen, not a silent logout | — |
| US-PRV-12 | Settings | Grievance contact as a tappable row with a stated response time | — |

### E18 · Reliability, errors and recovery

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-REC-1 | `StateLine` | The permanent, unscrollable bar. There is no neutral state | ok · attention · danger · checking |
| US-REC-2 | Home repair card | Pushes the mic below the fold; one primary action: *Turn it back on* | — |
| US-REC-3 | Voice | Recorded greeting within 3s; no silent failure | — |
| US-REC-4 | `CallCard` | Degraded badge with the reason in plain words | — |
| US-REC-5 | Offline strip | A thin `attention` strip under the state line: *No connection — I'll text you anything urgent* | — |
| US-REC-6 | — | No UI. Spike-proven | — |
| US-REC-7 | Restore | After re-verification, a summary screen: *Restored: 7 rules, 3 important people* | — |
| US-REC-8 | In-place prompt | The consequence is restated where the feature is used, with a one-tap grant. Never a global banner | — |
| US-REC-9 | `CallCard` | *This was wrong* on every card; opens a 3-option sheet matching the five outcomes | — |
| US-REC-10 | `DigestCard` | Uncertainty spoken and shown; audio always one tap away | — |
| US-REC-11 | Offline strip | Outage shown as *Saathi is having trouble — your calls go to voicemail* in `attention` | — |
| US-REC-12 | — | No UI. Release process | — |

### E19 · Account, pricing and offboarding

| Story | Surface | Treatment | States |
| --- | --- | --- | --- |
| US-ACC-1 | Promise screen | Price in Caption under the primary button, before any permission | — |
| US-ACC-2 | You → Billing | *Pay for a parent* as a row inside the Family section; the senior sees *Rohan pays for this* | — |
| US-ACC-3 | Billing | Screen-only, no voice path. System payment sheet | — |
| US-ACC-4 | `StateLine` + billing | Lapse shows in the state line as *Not answering — payment needed*, with what still works listed | warning · lapsed |
| US-ACC-5 | Settings | *Pause Saathi* with a duration picker; resuming re-runs the test call automatically | active · paused · resuming |
| US-ACC-6 | Delete account | Screen-only, consequence list, typed confirmation | — |
| US-ACC-7 | Delete account | Deletion includes a guided forwarding deactivation step, with its own `ForwardingStrip` | — |
| US-ACC-8 | Senior notice | If the guardian deletes, the senior gets a full-screen card and a choice, not a silent change | — |

## Screen generation prompts

Sixty-one prompts covering every screen in the product, end to end. They are written to be pasted into a design or UI-generation tool and produce a screen that already matches this spec.

### How to use them

1. **Always prepend P-00.** It carries the whole design system — tokens, type, spacing, component vocabulary and prohibitions. Without it, each prompt will invent its own.
2. **One prompt, one flow.** Where a screen has variants, the prompt asks for all of them in one pass so they stay consistent with each other.
3. **Mobile first.** Every prompt assumes a 390 × 844dp Android frame. Larger breakpoints are a later pass and are not specified here.
4. **Copy is verbatim.** The strings in the prompts are the real strings from this spec. Do not let a tool rewrite them — the wording is load-bearing, especially in the scam and consent screens.
5. **Ask for both themes.** Light and dark are both first-class. A prompt that returns only light is half-finished.

| Group | Prompts | Covers |
| --- | --- | --- |
| A · Foundations | P-00 | The master preamble |
| B · Onboarding | P-01 to P-13 | Stages 1 to 4: promise through first rules |
| C · Home and voice | P-14 to P-19 | The 40-second daily surface |
| D · Calls | P-20 to P-25 | Review and correction |
| E · Rules, people, context | P-26 to P-31 | What it was told |
| F · Quiet hours and live calls | P-32 to P-34 | DND and put-through |
| G · Tasks and bookings | P-35 to P-39 | Outbound work |
| H · Family and guardian | P-40 to P-45 | The distant child |
| I · Senior | P-46 to P-52 | The second scale |
| J · You, settings, account | P-53 to P-58 | Control and exit |
| K · System surfaces | P-59 to P-60 | Notifications and SMS |

---

### A · Foundations

#### P-00 · Master preamble

Prepend this to every prompt below.

```
You are designing screens for CallSaathi, an Android app for an AI voice agent that
answers a person's phone when they can't. The app is opened for about forty seconds a
day. It is a state surface with a microphone, not a feature app.

FRAME
Android, mobile first, EXACTLY 390 x 844 dp per frame. Do not narrow the frame to fit more
of them side by side — render at 390dp and scale the whole image down if you need a grid.
A narrower frame silently breaks the type scale: "What's your number?" must fit on ONE line
at Title size, and if it wraps, the frame is too narrow.
Status bar 24dp, gesture bar 16dp. Respect safe areas. Status bar time reads 10:30 on every
screen, in every frame, so a set of screens can sit together in one deck.
Produce every screen in BOTH light and dark themes.

VISUAL DIRECTION
Near-monochrome on warm paper. One indigo accent. Hairline 1dp borders, no shadows, no
elevation except bottom sheets. Low density: large type, generous spacing, one idea per
screen. Calm, not urgent. No illustrations, no mascots, no gradients, no glassmorphism.

COLOUR TOKENS — light / dark
Use these hex values EXACTLY. Do not substitute a near neighbour, do not round to a
standard palette, do not replace #FBFBF9 with #F5F5F5 or #0E0F12 with pure black. The
paper tones are deliberately warm and that warmth is most of the visual direction.
paper            #FBFBF9 / #0E0F12   app background
surface          #FFFFFF / #17181C   cards, sheets, rows
surface-sunken   #F2F2EE / #1C1D22   fields, players, wells
                 NOTE: sunken is DARKER than paper in light mode and LIGHTER than both
                 paper and surface in dark mode, because a darker-than-background fill
                 vanishes on OLED. In dark mode every sunken element also takes a 1dp
                 hairline border.
ink              #141416 / #F3F3F1   primary text
ink-muted        #5B5D63 / #A2A5AD   secondary text, timestamps
ink-faint        #8A8D94 / #71747C   placeholders, disabled
hairline         #E3E3DE / #2A2C32   all borders and dividers, 1dp
accent           #4B47D6 / #8E8BFF   microphone, primary buttons, links, focus
accent-ink       #FFFFFF / #141416   text on accent
accent-wash      #EEEDFC / #1E1D3A   selected rows, listening halo
ok               #0E7C5A / #4BD6A3   answering, healthy, done
ok-wash          #E4F3EC / #0E2A22
attention        #9A5B00 / #F3B14E   broken, missing, tentative
attention-wash   #FCF0DC / #2E2008
danger           #B3261E / #FF6B5E   scam and destructive only
danger-wash      #FBE9E7 / #33110F

TYPE — Inter for Latin, Noto Sans Devanagari / Tamil / Bengali for Indian scripts.
Display 32/40 w600 · Title 24/32 w600 · Headline 20/28 w600 · Body Large 17/26 w400
Body 15/22 w400 · Label 13/18 w500 · Caption 12/16 w400
Tabular figures in logs, times and durations. Minimum size 12dp.

SPACING AND SHAPE
4dp base. Screen padding 20dp, card padding 16dp, gap between cards 12dp.
Radius: control 8dp, card and sheet 16dp, chip and pill full.
Touch targets 48 x 48dp minimum, 8dp minimum gap between adjacent targets.

NAVIGATION
Bottom nav, exactly four tabs: Home · Calls · Rules · You. Icon plus label, always.
56dp tall, surface on paper with a 1dp top hairline. Never add a fifth tab.

COMPONENT VOCABULARY
StateLine (44dp honesty bar, top of Home, never scrolls), MicButton (96dp accent circle),
VoiceOverlay, DigestCard, CallCard, RuleCard, PersonRow, AlertSheet, PermissionStep,
ForwardingStrip, TaskCard, ApprovalCard, ConsentPanel, BigButton (Senior, 96dp), UndoBar.

HARD RULES
- No status is conveyed by colour alone. Every status is colour + icon + words.
- Red (danger) appears ONLY for scam and destructive actions. A declined sales call is
  ink-muted, never red.
- Exactly one primary action per screen.
- An icon never appears alone where a word would fit.
- Buttons are 56dp tall full-width (primary) or text buttons. No floating action buttons.
- No decorative animation. Motion only confirms an action or shows a state change.
- Layouts must survive 200% font scale: single column, wrapping, no truncation.
- Copy is final. Use the exact strings given. Do not rewrite, shorten or add exclamation marks.
- Radii are exact: 8dp on controls (buttons, fields, chips-with-corners), 16dp on cards and
  sheets. 12dp is not a substitute for either. Pills and chips are fully rounded.
- A primary button is either pinned to the bottom with 20dp padding, or sits directly under
  the content it completes. It never floats in the middle of empty space.
- Where a screen has a text cursor or an active input box, the active state leads the
  cursor — it marks the NEXT box to be filled, never the one just completed.
- When a prompt lists frames or states to draw, produce EVERY one of them as its own frame.
  Never merge two states into a single frame and never silently drop one, including the
  disabled, empty and waiting states — those are the ones that get skipped and they are
  the ones that break in production.
- No screen is ever a dead end. Every state must leave at least one action available to
  the user. If a state removes the primary action, something else must take its place.
```

---

### B · Onboarding

#### P-01 · The promise

Covers US-ONB-1, US-ACC-1.

```
Screen: Welcome. The first thing a new user sees. One sentence, one button, no carousel,
no feature list, no screenshots, no app-store-style value props.

LAYOUT, top to bottom
- Generous top space, roughly 30% of the frame, empty.
- Display, ink, two lines: "Saathi answers your phone / when you can't."
- 16dp gap. Body Large, ink-muted, three lines: "It asks who's calling and why, puts
  through what matters, and stops scam calls."
- Flexible space.
- Primary button, 56dp, full width, accent: "Get started"
- 12dp gap. Caption, centred, ink-muted: "Free for 30 days, then ₹299 a month"

NOTES
Price appears here, before any permission is ever requested. Do not move it, hide it
behind a link, or replace it with "Free to try".

EXCLUDE: logos larger than 32dp, onboarding dots, a Skip control, a Sign in link.
```

#### P-02 · Number and OTP

Covers US-ONB-2.

```
Two frames: number entry, then code entry.

FRAME 1 — Number
- Back chevron, 48dp target, top left.
- Title, ink, ON ONE LINE: "What's your number?"
- Body, ink-muted: "I'll answer calls to this number when you can't."
- 24dp gap. A single field on surface-sunken, 56dp, radius 8dp, with a 1dp hairline border
  in dark mode: fixed "+91" prefix in ink-muted, then a 10-digit input in Title size,
  tabular figures.
- Primary button, 56dp, accent: "Send code", PINNED TO THE BOTTOM with 20dp padding — not
  floating below the field. Disabled (surface-sunken fill, ink-faint text) until 10 digits
  are entered.

FRAME 2 — Code
- Title: "Enter the code"
- Body, ink-muted: "Sent to +91 98765 43210 · change"  (the word "change" in accent)
- Six separate 48 x 56dp boxes, surface-sunken, 8dp radius, 8dp gaps, Title size,
  auto-advancing, each with a 1dp hairline border in dark mode.
  The 2dp accent border marks the NEXT EMPTY box, never the one just filled. With four
  digits entered, boxes 1 to 4 hold digits in ink and box 5 carries the accent border.
- Below: Label, ink-muted, "Resend in 0:28" counting down, becoming an accent text
  button "Resend code" at zero.

PRODUCE EXACTLY SIX FRAMES, each in light and dark. Do not merge any two of them — each
is a distinct moment with a distinct action available.

1. Number — empty
   Field holds only the "+91" prefix in ink-muted. "Send code" is DISABLED: surface-sunken
   fill, ink-faint text, no accent anywhere on the screen.

2. Number — filled
   Ten digits entered. "Send code" is enabled and accent.

3. Code — entering
   Four digits in, boxes 1 to 4 in ink, box 5 carries the 2dp accent border.
   Below: "Resend in 0:28" in Label ink-muted.

4. Code — wrong
   All six boxes keep their digits and take a 2dp danger border.
   Body in danger beneath: "That code didn't work. Try again."
   Below that: "Resend in 0:28" in Label ink-muted.

5. Code — expired
   Boxes are empty and quiet: surface-sunken fill, hairline border, no accent box.
   An ATTENTION row, not a danger one — a 16dp attention triangle followed by Body in ink:
   "This code has expired."
   The user must always have a way out of this state, so a 56dp accent button is present
   and active: "Resend code". There is no countdown on this frame.

6. Code — resend cooling down
   Boxes empty and quiet as above. No error text of any kind.
   Label ink-muted: "Resend in 0:15"
   No button — the countdown replaces it until it reaches zero.

COLOUR DISCIPLINE ON THIS SCREEN
danger is used for exactly one thing: a code that was typed and rejected (frame 4).
An expired code is attention, because nothing went wrong and the fix is one tap.
Never show an expiry message and a resend countdown at the same time — they contradict
each other and leave the screen with no available action.

EXCLUDE: a WhatsApp option, a "we'll never spam you" reassurance line, a keyboard mockup.
```

#### P-03 · Language picker

Covers US-ONB-3, US-LNG-3.

```
Screen: Choose your language. Appears immediately after verification, before anything else.

LAYOUT
- Title, ink: "Which language should I speak?"
- Body, ink-muted: "You can change this later."
- A list of 5 full-width rows, 72dp tall, surface, 1dp hairline, 12dp radius, 8dp apart.
  Each row: the language name IN ITS OWN SCRIPT at Headline size in ink, the English name
  at Caption in ink-muted below it, and a 48dp speaker icon button on the right that plays
  a sample.
    हिन्दी — Hindi
    Hinglish — Hindi and English mixed
    English — Indian English
    தமிழ் — Tamil
    বাংলা — Bengali
- The selected row gets accent-wash fill and a 2dp accent border.
- Primary button, pinned bottom, 56dp: "Continue"

NOTES
Each row must render in its real script with correct line height — Devanagari, Tamil and
Bengali need 2dp more leading than Latin. Do not transliterate.

EXCLUDE: flags, a search field, a "more languages" row.
```

#### P-04 · Consent panel and age

Covers US-PRV-1, US-PRV-2, US-PRV-8, US-ONB-14.

```
Screen: What I'll collect. An itemised consent notice, not a wall of legal text.

LAYOUT
- Title: "What I'll collect, and why"
- Body, ink-muted: "In your language, in plain words. You choose the last four."
- A list of 5 read-only rows on surface, each: Label in ink for the data type, Body in
  ink-muted for the purpose, Caption in ink-faint for retention. 1dp hairline between rows.
    Your number and language — to run the service — kept while you have an account
    Call recordings — so you can hear messages — kept 30 days, you can change this
    Transcripts and summaries — for your digests — kept 90 days
    Who called and when — so I can apply your rules — kept 90 days
    Scam evidence — to report fraud — kept 180 days
- 24dp gap. Label, ink: "Your choices"
- Four switch rows, 56dp each, Body Large label with a Caption consequence beneath:
    Share my contacts — so I know who's calling          [ on ]
    Read my calendar free times — for bookings           [ off ]
    Let family see scam alerts — for Senior mode         [ off ]
    Use my calls to improve CallSaathi                   [ off ]
  The fourth MUST render visibly off.
- A line in Body, ink, inside an ok-wash card: "No one at CallSaathi hears your calls
  without your say."
- A single checkbox row: "I'm 18 or older"
- Primary button: "Agree and continue". Disabled until the age box is ticked.

EXCLUDE: scroll-to-accept, an "Accept all" shortcut, a link to a PDF, small print under 12dp.
```

#### P-05 · Permission steps

Covers US-ONB-4, US-ONB-5.

```
Four frames using one template. One permission per screen. The explanation ALWAYS precedes
the system dialog — never show a system dialog cold.

TEMPLATE
- Back chevron top left. Label, ink-muted: "Step 2 of 4"
- A 4-dot step indicator, 8dp dots, 8dp apart: filled accent for done and current,
  hairline for pending. Not a percentage bar.
- 32dp gap. Title, ink: the ask.
- 12dp gap. Body Large, ink-muted: one or two sentences, including what still works
  without it.
- Flexible space.
- Primary button, 56dp, accent: "Allow"
- 8dp gap. Text button, full width, 48dp, ink-muted: "Not now"  — equal prominence in
  position, lower in weight. Never greyed out or tiny.

THE FOUR FRAMES
1. Microphone — "Let me hear you" / "This is how you talk to me. Without it, you'll have
   to type."
2. Call screening — "Let Saathi answer calls" / "This lets me pick up the calls you don't
   want to take. Without it, I can still answer the ones you miss."
3. Contacts — "Let me see who's calling" / "I use this to know your family from a stranger."
   This frame adds three radio rows below the body text, 56dp each, before the buttons:
     Only my important people   (recommended, listed first)
     Selected groups
     All my contacts
   Each with a Caption consequence beneath.
4. Notifications — "Let me reach you" / "This is how I tell you about a call. Without it,
   I can only text you."

EXCLUDE: permission icons larger than 32dp, a "why we need this" expander, a progress
percentage.
```

#### P-06 · Permission denied

Covers US-ONB-6, US-REC-8.

```
Screen: shown immediately after a denial, before continuing. One per permission.

LAYOUT
- An attention-wash card, 16dp radius, 16dp padding, full width:
    Attention triangle icon 24dp in attention, inline with Headline ink: "Without this…"
    Body, ink, a specific list of exactly what stops, as 2 to 3 bullet rows with a small
    x glyph in ink-muted:
      Screen unknown mode won't work
      Do Not Disturb won't work
      I can still answer calls you miss
- Flexible space.
- Primary button, 56dp, accent: "Continue anyway"
- 8dp gap. Text button: "Let me allow it"

NOTES
"Continue anyway" is the PRIMARY action. The product continues in a reduced mode and says
so. Do not dark-pattern this screen by making the grant path the only prominent one.

EXCLUDE: a sad illustration, a warning sound, a blocking modal the user cannot leave.
```

#### P-07 · SIM picker

Covers US-ONB-13.

```
Screen: shown only on dual-SIM devices, between permissions and forwarding.

LAYOUT
- Title: "Which number should I protect?"
- Body, ink-muted: "I can only silence calls on a number whose forwarding I've tested."
- Two selectable rows, 72dp, surface, 1dp hairline:
    SIM 1 · Jio · •••• 4471     Headline ink / Caption ink-muted
    SIM 2 · Airtel · •••• 8832
  Selected row: accent-wash fill, 2dp accent border, a 24dp check in accent on the right.
- The unselected SIM, once one is chosen, gets a Caption chip in attention-wash:
  "not protected"
- Primary button: "Continue"

EXCLUDE: an option to protect both (not supported at launch), carrier logos.
```

#### P-08 · Forwarding

Covers US-ONB-7, US-ONB-8. The highest-drop-off screen in the product.

```
Four frames. The design job is to make three invisible network operations feel like three
small, recoverable steps.

FRAME 1 — Ready
- Title: "Turning on call forwarding"
- Label, ink-muted, with "change" in accent: "On Jio · change"
- An attention-wash card, 16dp padding: Body ink "Switch off Wi-Fi calling first."
  and an accent text link "Show me how ›"
- A ForwardingStrip: one surface card containing three 64dp rows, 1dp hairline between:
    ○  When you're busy
    ○  When you don't answer
    ○  When you're unreachable
  Each row: a 24dp state glyph on the left, Body Large label, a status word on the right
  in Label size.
- Primary button: "Turn it on"

FRAME 2 — Running
Row states: done rows show a check in ok and the word "done" in ok; the running row shows
a pulsing accent ring and "…"; pending rows are ink-faint circles with no status word.

FRAME 3 — All done
All three rows checked in ok. Primary button becomes "Test it".

FRAME 4 — One row failed
Only the failed row changes. It gets:
  ✕ glyph in danger, the word "failed" in danger, and a chevron.
  Expanded beneath it, inside the same card: Body ink-muted "Jio didn't accept the code."
  and two 48dp buttons side by side: "Try again" (accent) and "Set it by hand ›" (outline).
The other two rows stay exactly as they were. Do not reset the whole strip.

EXCLUDE: a generic spinner over the whole screen, a "contact support" link, a help-article
link in place of the manual instructions.
```

#### P-09 · Test call

Covers US-ONB-9.

```
Three frames. The only screen that asks the user to do nothing and wait.

FRAME 1 — Calling
- Everything centred, vertically and horizontally. No app bar.
- Three 12dp dots in accent, pulsing in sequence at 400ms.
- 32dp gap. Title, centred: "Calling you now"
- 12dp gap. Body Large, centred, ink-muted, two lines: "Your phone will ring. Decline it,
  and I'll answer."
- No buttons at all. There is no Skip.

FRAME 2 — Success
- A 64dp check in ok, scaling in over 400ms.
- Title, centred: "Forwarding is working"
- Body Large, centred, ink-muted: "Strangers now reach me first when you can't pick up."
- Primary button, pinned bottom: "Teach me your rules"

FRAME 3 — Didn't work
- A 64dp attention triangle.
- Title: "That didn't reach me"
- Body Large, ink-muted, naming the specific condition that failed: "Your phone rang, but
  the call didn't forward when you declined it."
- Primary button: "Try again" · Text button: "Set it by hand"

EXCLUDE: a Skip control on any frame, confetti, a success sound louder than a soft chime.
```

#### P-10 · Voice setup

Covers US-SET-1, US-SET-2, US-ONB-11.

```
Screen: the spoken setup conversation. Full-bleed paper, no app bar, no bottom nav.

LAYOUT
- Top third: the agent's current question in Title size, ink, centred, max 2 lines:
  "When are you usually busy, and who should always get through?"
- Middle: a live transcript of what the user is saying, Headline size, ink-muted,
  appearing word by word, centred, max 4 lines.
- Lower third, centred: the MicButton at 112dp with a 24dp accent-wash halo pulsing at
  1200ms, a live 24-bar waveform replacing the glyph.
- Below it, Label, ink-muted: "Tap to stop"
- A small text button bottom left, ink-muted: "Type instead"

NOTES
There is no text input field visible by default and no form anywhere in this flow. Rules
are only ever created by speaking or by the Type instead fallback.

EXCLUDE: chat bubbles, an avatar, a send button, suggested-reply chips.
```

#### P-11 · Read-back and disambiguation

Covers US-SET-3, US-SET-4.

```
Two frames. Every rule is confirmed visually as well as aloud.

FRAME 1 — Read-back
- Label, ink-muted, centred: "I heard"
- A numbered list of rule cards, each on surface, 16dp radius, 16dp padding, 8dp apart:
    1  You're at work 9 am to 5 pm on weekdays
    2  Amma always rings your phone
    3  I'll decline loan and credit card calls
  Body Large, ink. Numerals in accent, Label size.
- Flexible space.
- Primary button, 56dp: "Yes, do it"
- 8dp gap. Outline button, 56dp: "No, change it"

FRAME 2 — Disambiguation
- Title, 2 lines: "Which one is your manager?"
- Up to 4 selectable PersonRows, 72dp: 40dp avatar or initial circle, name at Body Large
  ink, number at Caption ink-muted in tabular figures.
- No "none of these" row — instead a text button below: "Say it again"

NOTES
Exactly one disambiguation question is asked, never two in a row. If it is still
ambiguous, the rule is not created and the agent says so.

EXCLUDE: confidence percentages, a "did I get that right?" star rating, an edit-text field
over the read-back.
```

#### P-12 · Name pronunciation

Covers US-ONB-11, US-SET-11.

```
Screen: how to say the user's name.

LAYOUT
- Title: "Did I say your name right?"
- Body, ink-muted: "Callers will hear this."
- A 72dp audio chip, centred, surface-sunken, full width, radius 12dp: a 32dp play
  triangle in accent, the name in Headline ink, and a 24-bar static waveform in ink-faint.
- 24dp gap. Two buttons side by side, 56dp: "Sounds right" (accent) and "Try again"
  (outline).
- A text button below: "Spell it for me"

EXCLUDE: phonetic notation, an IPA field, a recording countdown.
```

#### P-13 · Demo call and done

Covers US-ONB-10, US-ONB-12.

```
Two frames.

FRAME 1 — Demo
- Title: "Hear what your callers will hear"
- A surface card, 16dp padding, quoting the greeting in Body Large ink inside quotation
  marks, in the user's chosen language:
    "Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?"
- A 56dp play row beneath it inside the same card, surface-sunken: play triangle, waveform,
  "0:04" in tabular Caption.
- Primary button: "Sounds good"  ·  Text button: "Change my voice"

FRAME 2 — Setup complete
- A 64dp check in ok.
- Title, centred: "You're set up"
- Body Large, centred, ink-muted: "I'm answering your calls. I'll tell you when someone
  rings."
- Primary button: "Go to Home"

ALSO DRAW — Resume strip
A 44dp strip that appears at the top of any onboarding screen when a user returns
mid-setup: accent-wash, Body ink, "You stopped at call forwarding. Carry on?" with an
accent chevron.

EXCLUDE: a tour, a tooltip sequence, a "rate us" prompt, a share card.
```

---

### C · Home and voice

#### P-14 · Home, default

Covers US-SUM-1 to US-SUM-3, US-SUM-6, US-SUM-7, US-SUM-10, US-SUM-14, US-REC-1, US-SET-10.

```
Screen: Home, healthy state. The whole app for most users, most days. THREE elements only.

LAYOUT, top to bottom
1. StateLine, 44dp, full bleed, pinned, never scrolls: an 8dp dot in ok, then Body Large
   ink "Answering your calls". Background paper. Quiet by design.
2. 24dp gap. Label, ink-muted: "1:00 pm"
3. DigestCard, surface, 16dp radius, 16dp padding, 1dp hairline, with a 3dp accent left
   edge because it is unplayed:
     Body Large, ink, three lines, each its own line:
       "Three calls."
       "Rahul wants to meet at 7 pm."
       "Two sales calls declined."
     12dp gap, then a 48dp player row on surface-sunken, radius 8dp: a 24dp play triangle
     in accent, a thin progress track in hairline, and "0:27" in tabular Caption, ink-muted.
4. Flexible space.
5. MicButton: 96dp accent circle, centred horizontally, accent-ink microphone glyph, no
   shadow. Label beneath, ink-muted, centred: "Hold to talk"
6. 32dp gap. Bottom nav: Home (active, accent icon + label) · Calls · Rules · You.

ALSO DRAW
- Played state: the accent left edge is gone, the play triangle is ink-muted.
- "Earlier today" disclosure: a 48dp text row under the digest, ink-muted with a chevron,
  holding the previous two digests.

EXCLUDE: a greeting with the user's name, a date header, statistics, streaks, charts, a
search field, a settings gear, a notification bell, any card that rewards opening the app.
```

#### P-15 · Home, first run

Covers US-SUM-1, empty states.

```
Same Home skeleton as P-14, with the digest replaced.

- StateLine shows ok: "Answering your calls"
- In place of the DigestCard, a quiet centred block with NO card and NO border:
    Body Large, ink-muted, centred, two lines: "Nothing yet today. / I'll tell you when
    someone calls."
- The MicButton stays exactly where it is, same size, same position.
- One text button under the mic label, accent: "Try the demo call"

NOTES
The empty state does not move the microphone. A user's muscle memory for that button must
be identical on day one and day one hundred.

EXCLUDE: an illustration, an empty-box icon, a checklist of things to set up, a progress
meter toward "setup complete".
```

#### P-16 · Home, broken forwarding

Covers US-REC-1, US-REC-2, US-SET-11, US-ACC-4.

```
Same Home, in its failure state. This is the most important failure screen in the product.

LAYOUT
1. StateLine switches to attention: background attention-wash, a 20dp triangle in
   attention, Body Large ink "Not answering — tap to fix", a chevron on the right. The
   whole 44dp bar is tappable.
2. A repair card ABOVE the digest, surface with a 1dp attention border, 16dp radius:
     Attention triangle 24dp, inline Headline ink: "Your new SIM turned off call
     forwarding."
     12dp gap. Body, ink-muted: "Strangers are reaching you directly since 9:12 am."
     16dp gap. Primary button inside the card, 56dp, accent, full width: "Turn it back on"
3. The DigestCard moves below it.
4. The MicButton is pushed below the fold and is NOT visible without scrolling.

ALSO DRAW — payment lapse variant
Same structure, StateLine reads "Not answering — payment needed", card headline "Your plan
ended on 3 March", body lists what still works: "You can still talk to me and read old
messages." Button: "Renew".

NOTES
For a broken product there is exactly one primary action, and it is not talking. Pushing
the microphone off-screen is deliberate.

EXCLUDE: dismissing the repair card, a "remind me later" action, red — this is attention,
not danger.
```

#### P-17 · Home, offline and outage

Covers US-REC-5, US-REC-11, US-SUM-12.

```
Two variants of Home, both using a thin strip directly under the StateLine.

VARIANT 1 — No connection
- A 32dp strip, attention-wash, full bleed, 1dp hairline bottom: a 16dp icon and Body ink,
  "No connection — I'll text you anything urgent".
- Everything below is unchanged and still usable. Cached digests remain readable.

VARIANT 2 — Service outage
- The StateLine itself goes to attention: "Saathi is having trouble"
- Strip beneath, attention-wash: "Your calls are going to voicemail. I'll tell you when
  I'm back."
- The DigestCard area shows the last digest, badged with a Caption chip in ink-muted:
  "last updated 11:04 am".

EXCLUDE: a full-screen error page, a retry button that does nothing, a dinosaur.
```

#### P-18 · Home, guardian variant

Covers US-FAM-3, US-FAM-6, US-FAM-8, navigation model.

```
Home for a user who has a linked parent. Family gets NO fifth tab — it is a pinned card.

LAYOUT
1. StateLine for the user's own line, unchanged.
2. FamilyCard pinned directly beneath it, before the digest: surface, 16dp radius, 1dp
   hairline:
     Row: "Amma" in Headline ink, right-aligned status "● Protected" with an 8dp ok dot
     and Label ok text.
     12dp gap. Body, ink: "14 calls screened this week"
     Body, danger text (not a danger background): "1 scam stopped on Tuesday"
     16dp gap. Two text buttons in a row: "Call Amma" (accent) and "See what I can see"
     (ink-muted).
3. The user's own digest below.
4. MicButton and nav unchanged.

ALSO DRAW — her line is broken
The status becomes "▲ Not answering since Tuesday" in attention, and the card's first
action becomes "Help her fix it".

EXCLUDE: her call list, caller names, transcripts, a live activity feed, a map.
```

#### P-19 · Voice overlay

Covers US-SET-1, US-SET-3, US-SET-5, US-REL-6, US-SUM-8.

```
Five frames of one full-bleed overlay. Paper background, no app bar, no bottom nav.

1. LISTENING
   - Centred 112dp MicButton, accent fill, a 24dp accent-wash halo pulsing 0.96→1.0 at
     1200ms, a live 24-bar waveform in accent-ink replacing the glyph.
   - Above it: the live transcript in Headline, ink-muted, appearing word by word, centred,
     max 4 lines.
   - Below: Label, ink-muted, "Tap to stop"

2. THINKING
   - Mic shrinks to 96dp, halo stops, three 8dp dots cycle at 400ms inside the circle.
   - The transcript freezes and changes colour from ink-muted to ink.

3. SPEAKING
   - The agent's words in Body Large ink, centred, revealed as spoken.
   - The mic becomes an output waveform.
   - A 48dp pill button, outline, centred below: "Stop"

4. CONFIRMING
   - The read-back in Headline ink, centred: "Amma will always ring your phone."
   - Two full-width 56dp buttons: "Yes, do it" (accent), "No, change it" (outline).

5. ERROR AND REFUSAL
   - Error: Body Large ink-muted, centred, "I didn't catch that." Returns to LISTENING
     automatically after 1.5s — draw it with the mic already re-pulsing.
   - Refusal: an attention-wash card, Body ink: "I won't store a code or password in a
     message." with Caption ink-muted beneath: "Anyone who calls could hear it."

EXCLUDE: chat history, a scrollable conversation log, an avatar, typing indicators,
suggested prompts.
```

---

### D · Calls

#### P-20 · Calls list

Covers US-SCR-5, US-SCR-9, US-SCR-13, US-SCR-16, US-MSG-4, US-MSG-7, US-MSG-9, US-LNG-1.

```
Screen: Calls tab. One CallCard per handled call, grouped by day with sticky Label headers.

CALLCARD TEMPLATE — surface, 16dp radius, 1dp hairline, 16dp padding, 12dp apart
  Row 1: caller name or masked number in Headline ink (left), time in Caption ink-muted,
         tabular (right).
  Row 2: a 16dp outcome icon + the outcome in Label, with the category after an em dash.
  Row 3: the gist in Body ink, inside quotation marks, max 2 lines.
  Row 4: a 40dp action row — a small play control with duration, then up to two text
         buttons in accent.
  A language chip in the caller's own script sits at the end of row 2 when it is not the
  user's language.

DRAW THESE SIX CARDS IN ORDER
1. Message taken — "Rahul Mehta · 11:10 am" / "✉ Message taken" ink-muted /
   "Wants to meet at 7 pm" / play 0:31 · "Call back" · "Put through next time"
2. Put through — "Priya Sharma · 10:40 am" / "↗ Put through" ok / no gist / play 1:12
3. Declined, grouped — a single row card, NOT red: "2 sales calls declined" in Body ink,
   ink-muted x icon, a chevron to expand.
4. Scam — danger-wash fill, 1dp danger border: "Unknown number · 2:30 pm" /
   "⛊ Ended as a scam" in danger / "Claimed to be police, asked for money" /
   play 0:21 · "Report" · "This was real"
5. Suspicious — surface fill with a 1dp attention border only, no wash:
   "⚠ Suspicious — not connected" in attention / "Said he was from your bank"
6. Degraded — normal card with a Caption chip in ink-muted: "Handled by voicemail — the
   service was down"

ALSO DRAW
- A search field at the top of the list, surface-sunken, 48dp — but ONLY in the variant
  where 20+ calls exist. Draw a second frame without it.

EXCLUDE: avatars, unread badges, swipe actions as the only path to an action, red on
anything but card 4, a filter bar.
```

#### P-21 · Calls, empty

Covers empty states.

```
Calls tab with no history.

- Sticky header area stays.
- Centred in the remaining space, no card, no border, no illustration:
    Body Large, ink-muted, centred: "No calls handled yet."
    12dp gap. An accent text button, 48dp: "Try the demo call"
- Bottom nav unchanged, Calls active.

ALSO DRAW: the normal-empty variant for a user with history but nothing today —
"Nothing today." with no action button at all.

EXCLUDE: illustrations, empty-inbox graphics, tips, a sample card.
```

#### P-22 · Call detail, message

Covers US-MSG-2, US-MSG-4, US-MSG-7, US-MSG-8, US-SCR-4.

```
Screen: a single handled call, opened from a CallCard.

LAYOUT
- App bar: back chevron, title "Rahul Mehta" in Headline, time and duration in Caption
  ink-muted beneath.
- A 64dp player on surface-sunken, full width, radius 12dp: play triangle in accent, a
  24-bar waveform, elapsed / total in tabular Caption.
- 24dp gap. Label, ink-muted: "The message"
- Four labelled fields on surface, 1dp hairline between, 56dp each. Omit any field that is
  absent — never show an empty one.
    Who called      Rahul Mehta · +91 98765 43210
    Message         Wants to meet at 7 pm
    When            Today, 7:00 pm
    Call back on    Same number
- 24dp gap. A disclosure row, 48dp, ink-muted with chevron: "See transcript"
- Expanded transcript: alternating speaker labels in Label ink-muted ("Saathi" / "Rahul"),
  lines in Body ink. Uncertain words carry a 1dp dotted ink-faint underline; tapping shows
  a Caption tooltip "I may have misheard this".
- Pinned bottom action bar, surface, 1dp top hairline, 64dp: three text buttons —
  "Call back" · "Reply" · "Remind me"
- An overflow in the app bar holds: "Delete this call", "Put through next time",
  "This was wrong".

EXCLUDE: a sentiment score, a confidence percentage, an AI-summary badge, a share button.
```

#### P-23 · Call detail, scam

Covers US-SCM-3, US-SCM-5, US-SCM-8 to US-SCM-12, US-SCM-16.

```
Screen: the scam variant of P-22. Same skeleton, different head and actions.

LAYOUT
- App bar background danger-wash, 1dp hairline bottom. Title "Unknown number", subtitle
  "Tuesday, 2:30 pm · 0:21".
- A danger-wash card at the top, 16dp radius, 16dp padding, with a 24dp shield-alert icon
  in danger:
    Headline ink: "Ended as a scam"
    12dp gap. Two separate labelled lines so the user can judge for themselves:
      Label ink-muted "They claimed" / Body ink "To be a police officer"
      Label ink-muted "They asked for" / Body ink "A money transfer to avoid arrest"
- The audio player, transcript disclosure and fields exactly as P-22.
- A surface card: "This number is blocked until 12 April" in Body ink, with an accent text
  button "Unblock".
- Pinned bottom, two stacked buttons:
    Primary 56dp accent: "Report on Sanchar Saathi"
    Outline 56dp: "This was real"

ALSO DRAW THREE BADGED VARIANTS of the top card
- Guarded: Caption chip ink-muted, "I stayed on the line and cut in"
- Impersonation: headline "Claimed to be family — not connected", action
  "Ring their saved number"
- Genuine institution: attention not danger, headline "Asked them to call through their
  published number"

NOTES
Tone is neutral throughout. The agent never accuses, and neither does this screen.

EXCLUDE: a threat-level meter, a scam score, exclamation marks, a siren icon, the caller's
audio set to autoplay.
```

#### P-24 · Call detail, cross-language

Covers US-MSG-5, US-LNG-7.

```
Screen: a call handled in a language the user does not read.

LAYOUT
Same as P-22, with a two-tab segmented control under the player, 40dp, surface-sunken:
    [ Summary (Hindi) ]  [ Original (Tamil) ]
- Summary tab: the gist and fields in the user's language.
- Original tab: the transcript in Tamil script at correct leading, plus the audio player.
  A Caption line in ink-muted above it: "I've kept their own words and voice."

ALSO DRAW — unsupported language
A card in attention-wash replacing the fields: Body ink "I don't speak this language yet,
so I recorded it for you." The player remains. No transcript, no summary, no tabs.

EXCLUDE: an inline "translate" button that rewrites the original, a flag icon, a
machine-translation disclaimer longer than one line.
```

#### P-25 · Correction sheet

Covers US-SCR-16, US-REC-9, US-SCM-10, US-DND-6.

```
Bottom sheet, opened from "This was wrong" on any CallCard. Scrim #000000 at 40%.

LAYOUT
- 32 x 4dp drag handle, hairline, centred.
- Headline ink: "What should I have done?"
- Caption ink-muted: "Rahul Mehta · 11:10 am"
- 16dp gap. Five selectable 64dp rows, surface, 1dp hairline between, each with a 24dp
  icon and a Body Large label, and a Caption consequence beneath:
    Put them through        — "They'll ring your phone from now on"
    Take a message          — "What I did"   (marked as current, accent-wash, non-selectable)
    Offer a callback time
    Decline them            — "I'll decline this number from now on"
    It was a scam           — "I'll end calls from this number"
- Primary button, 56dp: "Save this rule"
- A Caption line, centred, ink-muted: "You can change or delete this later in Rules."

ON SAVE
Dismiss the sheet and show an UndoBar at the bottom of the screen for 6 seconds: surface,
1dp hairline, Body ink "Rahul will ring your phone from now on" with an accent text button
"Undo".

EXCLUDE: a free-text feedback field, a star rating, a "report to CallSaathi" checkbox, a
thank-you modal.
```

---

### E · Rules, people, context

#### P-26 · Rules list

Covers US-SET-6, US-SET-7, US-SET-12, US-REL-1, US-REL-4, US-REL-5, US-PRI-7, US-CTX-4, US-APT-1.

```
Screen: Rules tab. Everything the agent has been told, in the user's own words.

STRUCTURE
Sections with Label ink-muted headers, 24dp above each: "Your hours" · "Who gets through" ·
"What I decline" · "What I say to people" · "Who can book you"

RULECARD TEMPLATE — surface, 16dp radius, 1dp hairline, 16dp padding, 8dp apart
  Row 1: the rule in Body Large ink, phrased as the user said it, with a 48dp switch right.
  Row 2: Caption ink-muted, the source and date: "said on 12 Mar" / "from your calendar" /
         "noticed, you agreed" / "changed from a call"
  Optional row 3: expiry in Caption attention: "Expires at midnight"

DRAW THESE CARDS
  "I'm at work 9 am to 5 pm"            · said on 12 Mar · weekdays
  "Amma always rings"                   · said on 12 Mar
  "The plumber, today only"             · said at 9:04 am · Expires at midnight (attention)
  "No loan or credit card calls"        · said on 12 Mar
  "Tell Sneha I'll ring at lunch"       · said at 8:10 am · Expires at midnight
  "Clients can book 30 minutes, weekdays 3 to 6 pm" · said on 14 Mar
  "I'm looking for a home loan"         · said on 10 Mar · Closes 31 Mar (attention chip
                                          with a countdown)

ALSO DRAW
- A paused card: switch off, the whole card at 60% opacity, Caption "Paused".
- An overridden card: a Caption line in ink-muted, "A more specific rule applies to Sneha".
- A needs-permission card: 1dp attention border, Caption attention "Paused — needs contacts
  permission" with an accent text button "Grant".
- A collapsed "Expired (4)" section at the bottom, a 48dp disclosure row, ink-muted.

INTERACTION
Switching off never deletes. Deletion is long-press → confirm → UndoBar.

EXCLUDE: an "Add rule" button or any plus FAB — rules are created by voice only. No
drag-to-reorder, no priority numbers, no JSON-ish conditions.
```

#### P-27 · Rules, empty

```
Rules tab with nothing set.

- Centred, no card: Body Large ink-muted, two lines, "You haven't told me anything yet."
- 12dp gap. A surface card quoting an example the user can say, 16dp padding, Body Large
  ink in quotation marks: "I'm at work 9 to 5. Always put Amma through. No loan calls."
- 16dp gap. A 56dp accent button with a microphone glyph and the word: "Tell me"
- Tapping it opens the voice overlay from P-19.

EXCLUDE: a template gallery, preset rule chips, an illustration.
```

#### P-28 · People

Covers US-PRI-1, US-PRI-2, US-PRI-5, US-PRI-9, US-REL-2, US-RTY-10, US-ONB-5.

```
Screen: People, reached from the You tab.

STRUCTURE
- Section "Always get through · 3 people"
  PersonRows, 72dp, surface, 1dp hairline between: 40dp initial circle in accent-wash with
  the initial in accent, name in Body Large ink, relationship in Caption ink-muted.
  Under the name where relevant, a Caption line: "Rings in every mode" or "2 numbers".
- Section "Groups"
  A wrapping row of chips, 32dp, surface with 1dp hairline, Label ink:
  "Family 4" · "Friends 9" · "Work 11" · "Clients 6" · "Services 3"
- Section "Blocked · 2 numbers" — a 56dp disclosure row with a chevron.
- Pinned at the very bottom of the scroll, a 56dp surface-sunken strip, Body ink-muted:
  "Saathi can see: your important people only" with an accent text link "change".

ALSO DRAW
- An opted-out person: a Caption chip in ink-muted on their row, "Asked not to be called
  by Saathi".
- A long-press menu on a PersonRow: "Add to a group", "Remove from important",
  "Block this number".

EXCLUDE: a plus FAB, an import-contacts banner, presence or last-seen, profile photos
pulled from the internet.
```

#### P-29 · Blocked numbers

Covers US-SCM-8, US-SCR-9.

```
Screen: Blocked, opened from People.

- App bar: back, "Blocked".
- Rows, 72dp: the number in Body Large ink with tabular figures and masking
  "+91 98••• 4471", and the reason in Caption ink-muted: "Ended as a scam on 12 Mar" or
  "You blocked this on 14 Mar".
- Rows blocked by the scam detector carry a 16dp shield icon in danger and an expiry in
  Caption attention: "Blocked until 12 April".
- A 48dp text button "Unblock" at the end of each row, in accent.
- Empty state: Body Large ink-muted, centred, "No blocked numbers."

EXCLUDE: a block-list import, a community spam database, a report-all action.
```

#### P-30 · What Saathi knows

Covers US-CTX-1, US-CTX-2, US-CTX-5, US-CTX-6, US-CTX-8, US-PRV-4.

```
Screen: "What Saathi knows", reached from the You tab. A plain list, nothing scored or
grouped by confidence.

LAYOUT
- App bar: back, "What Saathi knows". Subtitle Caption ink-muted: "Everything I've learnt.
  Delete anything."
- Sections with Label headers: "Your hours" · "Your routines" · "What you're looking for" ·
  "Calls you're expecting"
- Fact rows, 72dp, surface, 1dp hairline between:
    Body Large ink: the fact in plain words — "You're at the gym 6 to 7 am"
    Caption ink-muted: the source — "you said · 12 Mar" / "from your calendar" /
    "noticed, you agreed · 4 Mar"
- Swipe left on any row reveals a 72dp danger-wash delete action with a trash glyph and the
  word "Delete". Deleting shows an UndoBar.
- An expected-call row carries a Caption attention line: "Waiting since this morning".
  When matched it disappears with a toast: "Your bank called. I put them through."
- A conflicting routine row carries a Caption attention line: "Your calendar says
  otherwise".

- A 56dp accent-outline button pinned at the bottom: "Ask me what I know"  (opens P-19)

EXCLUDE: confidence scores, a knowledge graph, categories like health or finance, an
"improve personalisation" toggle.
```

#### P-31 · Context suggestion

Covers US-CTX-3, US-TSK-1, US-TSK-2.

```
Two card patterns that appear inside the digest and on "What Saathi knows".

CARD 1 — Inferred fact, awaiting agreement
- surface with a 1dp attention border, 16dp radius, 16dp padding.
- Label ink-muted: "I noticed"
- Body Large ink: "You've declined five insurance calls this week."
- 12dp gap. Headline ink: "Should I decline them for you?"
- 16dp gap. Two 48dp buttons side by side: "Yes, do that" (accent) · "No" (outline)

CARD 2 — Suggested reminder
- surface, 1dp hairline.
- Label ink-muted: "From Rahul's call"
- Body Large ink: "Call him back after 5 pm"
- A 48dp time chip, surface-sunken, tappable: "Today, 5:00 pm"
- Three text buttons: "Save" (accent) · "Change" · "No"

NOTES
Nothing is ever saved by silence or by dismissal. An ignored card expires and says so.

EXCLUDE: auto-accept after a delay, a "smart suggestions" settings toggle, sparkle icons.
```

---

### F · Quiet hours and live calls

#### P-32 · Do Not Disturb

Covers US-DND-1, US-DND-2, US-DND-3, US-DND-8, US-DND-9, US-DND-10.

```
Three frames.

FRAME 1 — Start sheet (bottom sheet, scrim 40%)
- Drag handle. Headline ink: "How long should I keep it quiet?"
- Four duration chips in a wrapping row, 48dp, surface with 1dp hairline, the selected one
  accent-wash with a 2dp accent border: "1 hour" · "2 hours" · "Until 5 pm" · "Choose"
  There is NO "until I turn it off" option.
- 16dp gap. A surface-sunken card, 16dp padding, Label ink-muted "Who can still reach you"
  and three 40dp PersonRows with 32dp initial circles: Amma, Priya Sharma, "anyone who says
  it's urgent".
- Primary button, 56dp: "Start"

FRAME 2 — Home while active
- StateLine becomes accent-wash: a 20dp bell-off glyph in accent and Body Large ink
  "Quiet until 5 pm · Amma and 2 others can reach you"
- Everything else on Home unchanged.

FRAME 3 — Persistent notification
- Ongoing Android notification, not dismissible: app name, title "Quiet until 5 pm", body
  "Amma and 2 others can still reach you", and one action button: "End now".

ALSO DRAW — the end digest
A DigestCard badged with a Caption chip in ink-muted: "While you were quiet".

EXCLUDE: a timer ring animation, a slider for duration, a "focus mode" name, emoji status.
```

#### P-33 · Tile and widget

Covers US-DND-1, US-SET-10.

```
Two system surfaces, drawn at Android spec sizes.

QUICK SETTINGS TILE
- Off: hairline outline, ink icon (bell-off), label "Saathi quiet"
- On: accent fill, accent-ink icon, label "Saathi quiet", subtitle "until 5 pm"

HOME SCREEN WIDGET — 4x1
- surface, 16dp radius, 1dp hairline.
- Left: a 48dp accent circle with a microphone glyph, tappable, opening the voice overlay.
- Right of it, two lines: Body ink "Answering your calls" with an 8dp ok dot, and Caption
  ink-muted "Last digest 1:00 pm".
- A 48dp bell-off icon button at the far right for DND.
- Broken variant: the dot and text become attention, "Not answering — tap to fix".

EXCLUDE: a widget showing caller names or message content on the home screen.
```

#### P-34 · Put-through call screen

Covers US-DND-5, US-PRI-4, US-RTY-8, US-SCR-8, put-through journey.

```
Full-screen incoming call UI, replacing the system dialler. The user has three seconds and
their phone is at their ear.

LAYOUT
- paper background, no app bar.
- Top: Label ink-muted, centred: "CallSaathi"
- Centred block at roughly 35% height:
    Display ink, centred: "Vikram"
    8dp gap. Headline ink-muted, centred: "your cousin"
- 24dp gap. A reason card, full width, 16dp padding, 16dp radius, Body Large ink:
    "Says it's urgent — your uncle is in hospital"
  Background attention-wash ONLY when urgency was claimed. Otherwise surface with 1dp
  hairline.
- Flexible space.
- Two 72dp circular buttons, side by side with 48dp between, each with a label beneath in
  Label ink-muted:
    Left: ok fill, phone glyph, "Answer"
    Right: surface with 1dp hairline, envelope glyph, "Message"

DRAW THREE VARIANTS
1. Urgent (above).
2. Ordinary put-through: reason card on plain surface — "Delivery at your gate, needs a
   signature".
3. Connect mode from a retry task: Display "Priya Sharma", Headline ink-muted "is holding
   for you", no reason card.

EXCLUDE: a decline-with-red-button convention (the right action is Message, not reject), a
swipe-to-answer gesture as the only path, a photo background.
```

---

### G · Tasks and bookings

#### P-35 · Tasks list

Covers US-RTY-1, US-RTY-3, US-RTY-4, US-RTY-9, US-RTY-11, US-RTY-16.

```
Screen: Tasks, reached from the You tab and from the digest.

TASKCARD TEMPLATE — surface, 16dp radius, 1dp hairline, 16dp padding
  Row 1: "Priya Sharma" Headline ink, and a status word right in Label:
         "Trying" (accent) / "Reached" (ok) / "Stopped" (ink-muted) / "Paused" (attention)
  Row 2: Body ink-muted, the task in the user's words: "Tell her 7 pm works"
  Row 3: an attempts strip — eight 10dp dots, 8dp apart: filled accent for attempts made,
         hairline for remaining, a danger ring for a failed attempt.
  Row 4: Caption ink-muted, in words not jargon: "3 tries · next at 2:40 pm"
  Row 5: a text button in accent, "Stop"

DRAW THESE STATES
- Trying, 3 of 8 dots filled.
- Paused for quiet hours: "Paused until 8 am" in ink-muted, dots greyed.
- Reached: all relevant dots filled, an ok check, Body ink quoting them: "She says 7:30 is
  better."
- Wrong person: Caption ink-muted, "Someone else answered — I didn't pass the message on."
- Voicemail: Caption ink-muted, "Went to voicemail — I left nothing."
- Exhausted: "Stopped after 8 tries" with a text button "Try again tomorrow".

ALSO DRAW — at the limit
A surface-sunken strip at the top of the list, Body ink-muted: "You have 5 tasks running.
Stop one to start another."

EXCLUDE: a plus FAB (tasks are created by voice), a progress percentage, an ETA countdown
to the second.
```

#### P-36 · Task confirmation

Covers US-RTY-1, US-RTY-2, US-RTY-15.

```
Screen: the read-back shown when a retry task is created by voice.

LAYOUT
- Label ink-muted, centred: "I'll do this"
- A surface card, 16dp padding, with five labelled rows, Label ink-muted left in a fixed
  96dp column and Body Large ink right:
    Who        Priya Sharma · +91 98765 48832
    What       "Tell her 7 pm works"
    How        I'll pass on the message
    Until      9:00 pm today
    Tries      Up to 8, starting now
- 16dp gap. A surface-sunken card, 16dp padding: Body ink "Want to text her first so she
  knows the number?" and a 48dp outline button "Send her a text" that opens the user's own
  SMS app with the message pre-filled: "My assistant will call you from this number."
- Two pinned buttons: "Start" (accent 56dp) · "Change it" (outline 56dp)

EXCLUDE: an interval editor, an attempts slider, a "send anyway" that skips confirmation.
```

#### P-37 · Booking approval

Covers US-APT-4, US-APT-5, US-APT-6, US-APT-12.

```
ApprovalCard, appearing in the digest and as a Level 2 nudge.

LAYOUT — surface with a 1dp attention border, 16dp radius, 16dp padding
- Label attention: "Waiting for your yes"
- Headline ink: "Wednesday, 4:00 pm · 30 minutes"
- 12dp gap. Three labelled Caption/Body pairs:
    Who       Anil Kumar · +91 98765 11223
    Why       "Wants to discuss the Q2 contract"
    Where     Phone call
- 16dp gap. Two 48dp buttons: "Approve" (accent) · "Decline" (outline)
- Caption ink-muted below: "I'll tell him either way."

DRAW THREE MORE STATES
- Approved: the border becomes hairline, a 20dp ok check replaces the Label, Caption
  ink-muted "In your calendar · he's been texted".
- Moved: Label ink-muted "He moved this" with the old time struck through in ink-faint and
  the new time in ink.
- Expired: 60% opacity, Caption ink-muted "This expired — he was told you couldn't make it".

EXCLUDE: a calendar grid preview, an auto-approve countdown, a "suggest another time"
free-text field.
```

#### P-38 · Outbound booking

Covers US-APT-7, US-APT-8, US-APT-9, US-APT-11.

```
Two frames.

FRAME 1 — Read-back before calling
- Label ink-muted, centred: "Before I call"
- Five chips in a wrapping row, 40dp, surface with 1dp hairline, Label ink, each tappable
  to change:
    "Looks Salon"  ·  "Haircut"  ·  "Saturday"  ·  "After 4 pm"  ·  "Can shift by an hour"
- Caption ink-muted: "I'll give them your name and this number. Nothing else."
- Two buttons: "Call them" (accent) · "Change it" (outline)

FRAME 2 — Nothing fitted
- A surface card with a 1dp attention border:
    Headline ink: "Nothing matched what you asked for"
    Body ink-muted: "Looks Salon offered these instead:"
    Three selectable 56dp rows, surface-sunken, radius 8dp: "Saturday 2:00 pm" ·
    "Saturday 6:30 pm" · "Sunday 4:00 pm"
    A 56dp accent button: "Book the one I picked"
    A text button: "Leave it"
- Caption ink-muted: "I didn't book anything."

ALSO DRAW — in progress
A TaskCard variant: "Looks Salon · Calling now" with Caption "Working through their menu".

EXCLUDE: a payment step, a deposit field, a card-on-file prompt, a business search field.
```

#### P-39 · Reminders

Covers US-TSK-2, US-TSK-3.

```
Two frames.

FRAME 1 — Reminder list, inside the You tab
- Rows, 64dp, surface, 1dp hairline between: Body Large ink for the reminder, Caption
  ink-muted for the source and time — "from Rahul's call · today 5:00 pm".
- Overdue rows carry a Caption attention line: "Was due at 5:00 pm".
- Empty: "No reminders." in Body Large ink-muted, centred.

FRAME 2 — Due notification
- A Level 2 notification: title "Call Rahul back", body "You said after 5. It's 5:00 pm."
- Two action buttons with words: "Later" and "Done".
- Draw the in-app equivalent as a bottom sheet with the same two buttons at 56dp and a
  third text button "Change the time".

EXCLUDE: snooze intervals in a dropdown, a recurring-reminder editor, priority flags.
```

---

### H · Family and guardian

#### P-40 · Family, empty and invite

Covers US-FAM-1, US-SEN-1.

```
Two frames, in the guardian's own app.

FRAME 1 — Empty
- Title: "Protect a parent"
- Body Large ink-muted: "Saathi answers strangers before their phone rings, stops scam
  calls, and tells you straight away."
- A surface card listing exactly what you will and will not see, three rows each with a
  check in ok or an x in ink-muted:
    ✓ Scam alerts, straight away
    ✓ A daily count of calls screened
    ✕ Who called them
    ✕ What anyone said
- Primary button, 56dp: "Set this up for a parent"
- Caption ink-muted, centred: "They'll be asked for their permission in their own voice."

FRAME 2 — Invite sent
- A 64dp clock glyph in ink-muted, centred.
- Title, centred: "I've texted Amma a link"
- Body Large, centred, ink-muted: "When she opens it, I'll speak to her in Hindi and ask
  her permission. You'll see her progress here."
- Outline button: "Send the link again"

EXCLUDE: a "set it up without telling them" path, a covert mode, an account-takeover flow.
```

#### P-41 · Family setup mirror

Covers US-FAM-2.

```
Screen: the guardian watching their parent's setup, live. No call content, ever.

LAYOUT
- Title: "Amma is setting up"
- A vertical step list, 72dp rows, surface, 1dp hairline between, each with a 24dp state
  glyph:
    ✓ Chose her language — Hindi        done, ok
    ✓ Gave her permission               done, ok
    ◉ Turning on call forwarding        current, accent, pulsing
    ○ Test call                         pending, ink-faint
- Under the current row, Caption ink-muted: "She's on Jio. This is the step people get
  stuck on."
- A 56dp outline button: "Call Amma and help"

ALSO DRAW — stalled
The current row gets a 1dp attention border and a Caption attention line: "No progress for
20 minutes."

EXCLUDE: her screen mirrored, remote control of her phone, her keystrokes.
```

#### P-42 · Family dashboard

Covers US-FAM-6, US-FAM-8, US-FAM-9, US-SEN-4, US-SEN-5, US-SEN-11.

```
Screen: the linked parent's view. Restraint is the feature here.

LAYOUT
1. FamilyCard as described in P-18, full width at the top.
2. Section Label: "This week"
   A surface card with three plain rows, Body ink, no charts:
     14 calls screened
     1 scam stopped — Tuesday, 2:30 pm      (the date in accent, tappable)
     3 suspicious calls not connected
3. Section Label: "What I can see"
   A surface card, 16dp padding, six rows with checks in ok and crosses in ink-muted, all
   at the same Body size and weight:
     ✓ Scam alerts, straight away
     ✓ Daily counts of calls screened
     ✕ Who called her
     ✕ What anyone said
     ✕ Her recordings or transcripts
     ✕ Where she is
   1dp hairline, then Caption ink-muted: "Amma allowed this on 4 March. She can end it at
   any time, and I'll remind her every 90 days."
4. Section Label: "Linked family · 2 of 3"
   PersonRows for each linked person, with a Caption "added by Amma · 4 Mar".
5. A 56dp outline button: "Her important contacts"

EXCLUDE: a call log, a timeline, a map, a graph of activity, a "view her messages" link,
an upgrade prompt for more visibility.
```

#### P-43 · Guardian scam alert

Covers US-SCM-5, US-SCM-6, US-FAM-3, US-FAM-4, US-FAM-5, US-FAM-10.

```
Full-screen AlertSheet on the guardian's phone. This one SHOULD feel urgent — they can act.

LAYOUT
- A 72dp header strip, danger-wash, full bleed: a 24dp shield-alert glyph in danger,
  Headline ink "Scam call stopped", and Caption ink-muted beneath "Amma · Tuesday, 2:30 pm".
- 24dp gap. Body Large ink, three lines: "A caller told Amma's assistant he was from the
  police and asked for money. The call was ended. It is likely a scam."
- 16dp gap. An ok-wash card, 16dp padding, Body ink: "She was not connected and has been
  told she need do nothing."
- Flexible space.
- Primary button, 56dp, accent, full width: "Call Amma"
- 8dp gap. Two outline buttons side by side, 56dp: "▶ Hear it" · "What he said"
- 8dp gap. Outline button, full width: "Report on Sanchar Saathi ›"

NOTES
"Call Amma" is first in the tap order and rings her phone directly in every mode. The gap
between alarm and reassurance must be one tap.

EXCLUDE: a block button (already blocked), a "was this right?" survey above the fold, a
share-to-WhatsApp action, autoplay audio.
```

#### P-44 · Guardian daily summary

Covers US-FAM-6, US-SCM-13.

```
Two frames.

FRAME 1 — Notification
Level 3 channel, soft chime. Title "Amma · today", body "12 calls screened. 1 suspicious
call not connected." Expandable to the full list.

FRAME 2 — In-app card
- Label ink-muted: "Thursday"
- A surface card, rows in Body ink with counts right-aligned in tabular figures:
    Calls screened                 12
    Put through to her              4
    Messages taken                  2
    Sales calls declined            5
    Suspicious, not connected       1
- Under the last row, a Caption ink-muted line with the claim only, never the transcript:
  "Someone said he was from her bank."
- No actions on this card except a 48dp text button: "Call Amma"

EXCLUDE: caller names, numbers, transcripts, audio, or any way to reach them from here.
```

#### P-45 · Remote edit and ended

Covers US-FAM-7, US-FAM-11, US-SEN-10, US-SEN-13.

```
Two frames.

FRAME 1 — Editing her rules remotely
- Standard RuleCards as in P-26, but with a persistent 56dp strip pinned above the list,
  attention-wash, Body ink: "Amma will be told about any change you make here."
- After a change, an UndoBar plus a Caption confirmation: "I've told her: 'Rohan added Dr
  Mehta to your important contacts.'"

FRAME 2 — She ended it
- The FamilyCard is replaced by a quiet surface card, 1dp hairline, 16dp padding:
    Headline ink: "Amma ended this on 4 June"
    Body ink-muted: "She's still protected. I no longer send you her alerts."
- No buttons at all. No "ask again", no "re-invite", no appeal.
- Caption ink-muted: "If she wants to, she can link you again from her phone."

EXCLUDE: a re-request button, a notification prompt to ask her, a reason-for-leaving survey.
```

---

### I · Senior

All Senior screens use the Senior scale: Display 44/54, Title 32/42, Headline 28/38, Body
Large 24/36. Touch targets 72dp minimum, BigButtons 96dp. No bottom nav. Maximum three
elements per screen. Contrast 7:1 — ink on paper only, no ink-muted body text.

#### P-46 · Senior consent

Covers US-SEN-3, US-SEN-14, US-PRV-9.

```
Screen: on the senior's own phone, after she opens the SMS link. Senior scale.

LAYOUT
- Generous top space.
- Title, 32dp, ink, centred, three lines: "Your son Rohan wants to help protect your phone
  from scam calls."
- 24dp gap. Body Large, 24dp, ink, centred: "He will be told when a scam call is stopped.
  He will not hear your calls."
- Flexible space.
- Two BigButtons, 96dp, stacked, 16dp apart, full width:
    "Yes, that's fine"   accent fill, accent-ink, 28dp Headline
    "No, thank you"      surface, 1dp hairline, ink
- 16dp gap. Body, 20dp, ink, centred: "You can change your mind any time by telling me."

NOTES
The agent reads this aloud in her language as the screen appears, and records her spoken
answer. Both buttons are equal in size. The refusal is never smaller or greyer.

EXCLUDE: fine print, scrolling, a checkbox, a "learn more" link, any text under 20dp.
```

#### P-47 · Senior home

Covers US-SEN-12, US-SEN-1.

```
Screen: the senior's entire app. Three buttons. Nothing else, ever.

LAYOUT
1. StateLine, 64dp, full bleed: a 12dp ok dot and Body Large 24dp ink, "Saathi is
   answering".
2. 32dp gap.
3. Three BigButtons, 96dp tall, full width, 20dp apart, surface with a 1dp hairline,
   16dp radius. Each: a 32dp icon in accent on the left with 24dp padding, then the label
   in Headline 28dp ink.
     ☏  Who called?
     ⃠  Don't disturb
     ♥  Call family
4. Nothing below. No bottom nav, no gear, no bell, no scroll.

ALSO DRAW — broken state
StateLine becomes attention-wash, 12dp triangle, "Saathi is not answering". A fourth
BigButton appears ABOVE the three, accent fill: "Fix this". This is the only case where a
fourth button exists.

EXCLUDE: a microphone button on this screen (she speaks to the agent by holding anywhere,
or it speaks first), a clock, the weather, a photo, her name, a battery indicator.
```

#### P-48 · Senior, who called

Covers US-SEN-7, US-SEN-8.

```
Screen: full-screen list, opened from the first BigButton.

LAYOUT
- A 72dp app bar: a 48dp back chevron and Title 32dp ink, "Who called".
- Rows, 96dp tall, surface, 1dp hairline between, 12dp apart:
    Line 1: Body Large 24dp ink — "Dr Mehta's clinic"
    Line 2: Body 20dp ink — "Your appointment is Tuesday at 11"
    Right: a 56dp play circle in accent-wash with an accent triangle.
- Newest first. No timestamps smaller than 20dp — put the time on line 2 in words:
  "This morning".
- A 96dp BigButton pinned at the bottom: "Hear all of them"

ALSO DRAW
- Empty: Body Large 24dp ink, centred, "Nobody called today."
- A scam row: danger-wash fill, "A caller pretending to be the police was stopped." with
  no play button and no actions.

EXCLUDE: a scrollbar, pull-to-refresh as the only way to update, swipe actions, timestamps
in Caption size, more than two lines per row.
```

#### P-49 · Senior, quiet and call family

Covers US-SEN-12, US-DND-1.

```
Two screens, each opened from a BigButton.

SCREEN 1 — Don't disturb
- App bar with back, Title "Don't disturb".
- Body Large 24dp ink: "Your phone will stay quiet. Rohan and Dr Mehta can still reach you."
- Three BigButtons, 96dp: "For one hour" · "Until this evening" · "Until tomorrow morning"
- When active, the screen is replaced by: a 64dp ok check, Title "Quiet until 5 o'clock",
  and one BigButton "Turn it off now".

SCREEN 2 — Call family
- App bar with back, Title "Call family".
- Up to three BigButtons, 96dp, one per linked person, each with a 48dp initial circle and
  the name in Headline 28dp: "Rohan" · "Sunita".
- Tapping dials directly. No confirmation sheet, no dialler, no number shown.

EXCLUDE: a duration slider, a contact picker, a keypad, an "add someone" action.
```

#### P-50 · Senior scam alert

Covers US-SCM-17, US-SCM-4, US-SEN-8. The most carefully designed screen in the product.

```
Full-screen takeover on the senior's phone, immediately after a scam call is ended.
Senior scale.

LAYOUT
- paper background. NOT danger-wash. NOT red.
- A 72dp check glyph in ok, top-centred with generous space above. A CHECK, not a warning
  triangle — the event being reported is a success and the threat is already over.
- 32dp gap. Display 44dp, ink, centred, two lines:
    "A caller pretending to be
     the police was stopped."
- 24dp gap. Title 32dp, in ok, centred, two lines:
    "You need not do anything.
     Rohan has been told."
- Flexible space.
- Two BigButtons, 96dp, stacked, 16dp apart:
    "▶  Hear this again"      surface, 1dp hairline
    "☏  Call Rohan"           accent fill
- Nothing else. No third button.

HARD RULES FOR THIS SCREEN
- No red anywhere.
- No decision to make: no "Block this number", no "Was this a scam?", no "Report".
  The block already happened without her.
- The first clause is the resolution, never the threat.
- The agent speaks this aloud at 0.85x speed as the screen appears.

EXCLUDE: a warning triangle, a siren, a red header, exclamation marks, the caller's number,
the recording set to autoplay, a countdown, anything she must dismiss to use her phone.
```

#### P-51 · Senior, announce a caller

Covers US-SEN-9.

```
Full-screen, shown while a genuine unknown caller waits on hold. Senior scale.

LAYOUT
- Title 32dp ink, centred, three lines: "Someone from Dr Mehta's clinic is calling about
  your appointment."
- 32dp gap. Two BigButtons, 96dp, stacked:
    "Put them through"     accent fill
    "Not now"              surface, 1dp hairline
- 24dp gap. A third, visually quieter 72dp outline button, full width, Body Large 24dp:
    "Always let this clinic through"

NOTES
The third button is how her important-contacts list grows without anyone opening a settings
screen. It must be reachable but clearly secondary to the immediate decision.

EXCLUDE: the caller's number, a timer, a "who is this?" option, more than three buttons.
```

#### P-52 · Senior notice card

Covers US-SEN-10, US-SEN-11, US-PRV-9, US-ACC-8.

```
Full-screen notice, used for every change made on her behalf and for the 90-day reminder.
Senior scale. Spoken aloud as it appears.

TEMPLATE
- A 56dp icon in accent, top-centred (person-plus, shield, or bell depending on the notice).
- Title 32dp ink, centred, the change in her son's name and plain words.
- Body Large 24dp ink, centred, one line of consequence.
- One BigButton, 96dp: "All right"
- A second, quieter 72dp outline button where a choice exists.

DRAW FOUR INSTANCES
1. Remote change — "Rohan added Dr Mehta to your important contacts." /
   "Their calls will ring your phone." / "All right" · "Undo this"
2. 90-day reminder — "Rohan can see when a scam call is stopped." / "He cannot hear your
   calls or see who rang." / "All right" · "Stop sharing with him"
3. Report filed — "Rohan reported Tuesday's scam call to the government." / "You need not
   do anything." / "All right"
4. Guardian left — "Rohan's account has closed." / "You are still protected. Would you like
   someone else to get your alerts?" / "Not now" · "Choose someone"

EXCLUDE: a dismiss X in the corner, a "don't show again" checkbox, stacking two notices on
one screen.
```

---

### J · You, settings, account

#### P-53 · You hub

Covers navigation model, US-CTX-1, US-PRI-9.

```
Screen: the fourth tab. A flat list of destinations, two levels deep at most.

LAYOUT
- Title at the top of the scroll, 32dp above the first group: "You"
- Grouped 64dp rows on surface, 1dp hairline between, 16dp between groups, each with a
  24dp icon in ink-muted, a Body Large ink label, and a chevron:
    Group 1   People · What Saathi knows · Tasks · Reminders
    Group 2   Family
    Group 3   Languages and voice · When I tell you things · Forwarding
    Group 4   Privacy and recordings · Your plan
    Group 5   Help · About
- Rows needing attention carry a Caption attention line beneath the label, never a red dot:
  "Forwarding — Not working since 9:12 am"

EXCLUDE: a profile header with an avatar and an edit-photo affordance, a settings search, a
"Pro" badge, achievement counts.
```

#### P-54 · Languages and voice

Covers US-LNG-3, US-LNG-8, US-SCR-2.

```
Screen: two distinct settings that must never be merged into one.

LAYOUT
- Section Label: "I speak to you in"
  One 64dp row showing the current choice with a chevron: "हिन्दी Hindi"
- Section Label: "Callers may speak"
  Five 56dp switch rows, one per launch language, each in its own script. At least one must
  remain on.
- Section Label: "My voice"
  Two to four 72dp selectable rows per language, each with a 48dp play button, the voice
  name in Body Large ink, and a Caption describing it in the words callers hear:
    "Asha — a woman's voice"
    "Vikram — a man's voice"
  Caption ink-muted under the section: "Hindi verbs change with the speaker, so each voice
  has a fixed gender."
- Section Label: "What callers hear"
  A surface-sunken card quoting the full greeting in the selected language and voice, with
  a play row.

EXCLUDE: a pitch or speed slider, a "custom voice" or voice-cloning option, a preview that
uses the user's own recorded voice.
```

#### P-55 · Privacy and recordings

Covers US-PRV-3 to US-PRV-8, US-PRV-10, US-PRV-12.

```
Screen: the control the whole product's trust rests on.

LAYOUT
- Section Label: "Keep recordings for"
  Four chips in a row, 48dp, the selected one accent-wash with a 2dp accent border:
    "Don't keep them" · "7 days" · "30 days" · "90 days"
  A Caption ink-muted consequence line beneath that CHANGES with the selection:
    for "Don't keep them" — "I'll still screen calls and write summaries. You won't be able
    to hear what anyone said."
- Section Label: "Transcripts and summaries" — the same four chips, capped at 90 days.
- Section Label: "Your choices" — the four switches from P-04, with identical wording, each
  with its grant and withdrawal in the same row at the same weight.
- A surface card, ok-wash: "No one at CallSaathi hears your calls without your say. Every
  time someone does, it's logged."
- Section Label: "Your data"
  Three 64dp rows: "Export everything" · "Delete all recordings" · "Delete my account"
  The last in danger text.
- A 64dp row at the bottom: "Something wrong? Write to us" with a Caption ink-muted "We
  reply within 7 days."

EXCLUDE: a privacy score, a "recommended" badge on the longest retention, a dark-pattern
confirm that keeps data by default.
```

#### P-56 · Forwarding and rhythm

Covers US-SET-11, US-REC-2, US-SUM-13, US-SEN-8.

```
Two screens.

SCREEN 1 — Forwarding
- A status card at the top mirroring the StateLine: ok or attention, with the last check
  time in Caption: "Checked 20 minutes ago".
- A ForwardingStrip showing all three conditions and their individual state, as in P-08.
- Rows: "Your operator — Jio" · "The number I answer on — +91 80 4567 8900" (tabular,
  copyable).
- Two buttons: "Test it now" (outline) and, when broken, "Turn it back on" (accent).
- A Caption line: "I check this every week and after you change your SIM."

SCREEN 2 — When I tell you things
- Section "Digests": a row showing the current rhythm in the user's own words — "Every two
  hours, 8 am to 10 pm" — with a chevron. Editing offers three presets and "Tell me in your
  own words" which opens the voice overlay.
- A switch row: "Play by itself on headphones and in the car" — off by default.
- A switch row: "Hold digests during my meetings" — on by default.
- Section "Always interrupt me for": a read-only list of the six urgent cases, each with a
  check in ok. None of them is switchable. A Caption explains: "Scam alerts and urgent
  messages always reach you."

EXCLUDE: a quiet-hours grid, per-category notification toggles, a master mute for alerts.
```

#### P-57 · Plan, pause, pay

Covers US-ACC-1 to US-ACC-5.

```
Screen: Your plan.

LAYOUT
- A surface card: Headline ink "₹299 a month", Body ink-muted "Renews on 12 April",
  Caption ink-muted "Paid with UPI ••••@okaxis".
- Section "Who you're paying for"
  Two 72dp rows with initial circles: "You" and "Amma — ₹299". A 48dp outline button:
  "Pay for someone else".
- Section "Pause"
  A 64dp row: "Pause Saathi" with a Caption "Your rules are kept. Calls go back to ringing
  normally." Tapping opens a sheet with three duration chips and a Caption: "I'll turn
  forwarding off, and test it again when you come back."
- Section "Change or cancel"
  Two rows: "Change plan" and "Cancel" in danger text.

DRAW — paused state
The whole screen gets a 56dp attention-wash strip at the top: "Paused until 20 March" with
a text button "Resume now".

NOTES
Payment is screen-only. There is no voice path to spending money.

EXCLUDE: a countdown-pressure banner, a "most popular" plan badge, a win-back discount
modal on the cancel row.
```

#### P-58 · Export and delete

Covers US-PRV-6, US-PRV-7, US-ACC-6, US-ACC-7.

```
Two flows.

EXPORT
- Screen: Title "Export everything", Body ink-muted listing what is included: "Your rules,
  your call history, transcripts, summaries and recordings you've kept."
- Primary button: "Prepare my data"
- States: preparing (a determinate progress row, Body "This can take a few minutes") and
  ready (an ok check and a "Save the file" button).

DELETE ACCOUNT — screen only, never by voice
- Title, ink: "Delete your account"
- A surface card with a 1dp danger border listing consequences as rows, each with an x
  glyph in danger:
    Your recordings, transcripts and summaries are deleted
    Your rules and important contacts are deleted
    Amma's link to you ends, and she'll be told
    Call forwarding is turned off, so your phone rings normally again
    Scam evidence under an open report is kept until the report closes
- 24dp gap. A field, surface-sunken, 56dp: "Type DELETE to confirm" — a typed confirmation,
  not a checkbox.
- Primary button, 56dp, danger fill, disabled until typed: "Delete my account"
- Text button: "Keep my account"

THEN — forwarding deactivation
A final screen with a ForwardingStrip running in reverse, three rows turning off, so the
user's phone is left working normally. Title: "Turning call forwarding off".

EXCLUDE: a retention offer, a discount, a "we're sorry to see you go" survey before
deletion, a soft-delete that keeps data silently.
```

---

### K · System surfaces

#### P-59 · Notifications

Covers US-SUM-3 to US-SUM-5, US-SCM-4 to US-SCM-6, US-PRI-4, US-FAM-3.

```
Draw all four levels as Android notifications, collapsed and expanded, light and dark.

LEVEL 1 — Scam. Own channel, bypasses silent and DND. Distinct two-tone chime, long double
haptic.
  Collapsed: app name, title "Scam call stopped", body "A caller said he was from the
  police and asked Amma for money."
  Expanded: adds the full two-line claim and ask, and two action buttons with words:
  "Call Amma" and "Hear it".
  Accent colour on the small icon: danger.

LEVEL 2 — Urgent nudge. High importance, standard alert, single haptic. Vibration only
during calendar meetings.
  Title "Vikram says it's urgent", body "Your uncle is in hospital."
  Actions: "Connect" and "Message".
  Six variants to draw: urgent message · missed priority call · delivery at the door ·
  deadline within two hours · booking awaiting approval · scam alert.
  Accent colour: attention.

LEVEL 3 — Digest. Default channel, soft chime, no haptic. Silent during meetings and on
silent.
  Collapsed: title "1:00 pm", body "Three calls. Rahul wants to meet at 7 pm."
  Expanded: all items as separate lines in the fixed digest order, plus a play action.
  There is at most ONE digest notification at a time — it is replaced, never stacked.
  Accent colour: accent.

LEVEL 4 — Log. No notification at all. Draw nothing; show the Calls entry instead.

ALSO DRAW
- The grouped nudge: "3 things happened" collapsed, expanding to three lines.
- The ongoing DND notification from P-32.

HARD RULES
Every action button shows its words, never a bare icon. The scam channel cannot be muted
from inside the app.

EXCLUDE: a rich image, a progress bar, a reply-inline text field, emoji in any title.
```

#### P-60 · SMS fallback

Covers US-SUM-12, US-SCM-5, US-REC-5.

```
Draw three SMS messages as they appear in the phone's own messaging app. Plain text, no
links, under two segments each.

1. URGENT, after push failed
   "CallSaathi: Vikram called and said it's urgent — your uncle is in hospital. Call him
   on 98765 48832."

2. SCAM ALERT to a family member
   "CallSaathi: A caller told Amma's assistant he was from the police and asked for money.
   The call was ended. She is fine and has been told she need do nothing."

3. DIGEST, after two hours offline
   "CallSaathi: 3 calls while you were offline. Rahul — meet at 7pm. Dr Mehta's clinic —
   appointment Tuesday 11am. 2 sales calls declined."

HARD RULES
No shortened links, no "click here", no OTP-like codes, nothing that looks like the scams
the product exists to stop. The sender shows as the CallSaathi registered header.

EXCLUDE: links of any kind, an unsubscribe footer, a marketing signature.
```

---

## Design QA checklist

A screen is not done until all of these pass.

- [ ] Light and dark both drawn, both at 4.5:1 body contrast
- [ ] Rendered at 200% font scale with no clipping or truncation
- [ ] Rendered in Devanagari, Tamil and Bengali with correct line heights
- [ ] Senior variant drawn where the story reaches Senior mode
- [ ] Empty, loading, error, offline and degraded states all drawn
- [ ] Every status pairs colour with an icon and words
- [ ] Every touch target 48dp, or 72dp in Senior
- [ ] TalkBack order walked and announced correctly
- [ ] `prefers-reduced-motion` variant drawn
- [ ] Every destructive or rule-creating action has an `UndoBar`
- [ ] No red outside scam and destructive actions
- [ ] One primary action on the screen, and only one

## Open design questions

- [ ] Does the indigo accent read as a bank or a government app in India, and is a warmer accent better for trust? Test with the senior cohort before P2.
- [ ] Should the guardian see a count of ordinary calls, or only flags? The design shows counts without identities; the UX spec leaves the policy open.
- [ ] Is a 96dp microphone too large for one-handed reach on a 6.7" phone, and should it sit lower?
- [ ] Should the digest auto-play on open for users who have played the last five digests in a row? It saves a tap and risks a surprise in public.
- [ ] Does the Senior scam alert's tick icon read as *resolved* or as *confirmed scam*? This needs testing before anything else in Senior mode.
- [ ] Is a bottom nav right at all, given the app is opened for forty seconds? A single scrolling Home with sections is the alternative.
- [ ] What does Home look like for a guardian who is not themselves a user — someone who installed it only for a parent?
