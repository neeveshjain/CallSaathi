# Remaining tasks

What is not built or not finished, as of 29 November 2026. Decisions already taken are in `DECISIONS.md`; the order of work is in `BUILD_PLAN.md`.

## Needs a decision or a service

- [ ] **Real number verification.** The code in setup is simulated: no SMS is sent and any six digits pass (D-19). Two routes were built and reverted: verifying by a call to the Exotel number, and Twilio Verify (its trial needs a credit card). SMS to Indian numbers generally needs DLT registration.
- [ ] **Put-through to the user's phone.** The code is built but off. It needs the Passthru and Connect applets added to the Exotel flow, then `PUT_THROUGH=on` in `.env`. Never tried on a real call.
- [ ] **Lock the call stream.** Add `?key=<STREAM_SECRET>` to the Exotel Voicebot URL and set `STREAM_KEY_REQUIRED=on`. Until then anyone who learns the tunnel address can open a call.
- [ ] **A fixed tunnel address.** The Cloudflare quick tunnel changes on every restart, so the Exotel URL has to be pasted again each time. Options: a Cloudflare named tunnel (free, needs a domain), ngrok's free fixed address, or Tailscale Funnel.
- [ ] **Payments.** The screens say ₹299 a month after 30 free days; nothing charges. Pricing is still open in PRODUCT_SPEC.
- [ ] **`poc/forwarding/`.** Hrushikesh's Twilio proof of concept is in the repo. Decide whether to keep, move or remove it.

## Needs native code (does not run in Expo Go)

- [ ] **Android one-tap forwarding and call screening.** Forwarding is done by hand, one code at a time, on both platforms.
- [ ] **Reading the phone's SIMs.** The SIM picker is left out of setup because the app cannot read them.
- [ ] **Real permission dialogs.** "Allow" in setup grants without asking the system.
- [ ] **Showing who is calling and why before the phone rings** on a put-through call (P-34 exists as a screen only).

## Not built

- [ ] **Outbound calling:** tasks, retries, bookings, and "Reply" to a caller.
- [ ] **Family and Senior modes on real data.** They run on demo data only.
- [ ] **A notification when a reminder falls due.** Reminders are saved and listed; nothing fires.
- [ ] **A live transcript during a call.** The transcript appears after the call ends.
- [ ] **A check that forwarding is still switched on.**
- [ ] **Sanchar Saathi report pre-fill.** "Report" opens the portal's home page.
- [ ] **Help, About and similar static screens.**

## Built, not yet tried on a real phone or call

- [ ] Recordings played in the app
- [ ] Importing the phone's contacts from People (built with `expo-contacts`; not yet run on a phone). Setup's "Share my contacts" step still does not import
- [ ] Do Not Disturb
- [ ] The voice overlay (speak or type an instruction, read-back, confirm)
- [ ] "Did I say your name right?" speaking the name
- [ ] The Home digest: one entry per call with its time, and the play button
- [ ] "Hello, are you still there?" on a silent line
- [ ] The iPhone link that opens the Mobile Service settings (which of the candidate links works)

## Housekeeping

- [ ] **Set the user's name in the app** so the agent introduces itself with it.
