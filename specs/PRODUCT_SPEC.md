# CallSaathi Product Spec

28 November 2026 · Neevesh Jain

## Summary

CallSaathi is a voice agent that answers your phone when you can't, asks the caller what they want in their language, and acts on the answer. It puts through calls that matter, takes messages, declines sales calls, and ends scam calls with a spoken warning to you and a family member.

It serves working people who cannot pick up between 9 and 5, and senior citizens at home who are targets of phone fraud. The senior's adult child, usually in another city, is the third user: they set it up and receive the alerts.

This spec covers all 13 features in the product brief across four areas. It proposes a telephony feasibility spike followed by three release phases: Screen, Protect and Act.

| Aspect | Decision in this spec |
| --- | --- |
| Product | A voice agent that screens, answers and places phone calls on one person's behalf |
| Users | Working professionals, senior citizens, and adult children acting as family guardians |
| Platform | Android app first; iOS after public launch |
| How calls reach the agent | Conditional call forwarding from the user's SIM to a CallSaathi number dedicated to that user |
| Launch languages | Hindi, Hinglish and Indian English in the beta; Tamil and Bengali at public launch |
| Feature areas | Answering calls, calling out, setup and personalization, keeping you informed |
| Primary interface | Speech. The app screen exists for consent, review and recovery |

## Problem and opportunity

A ringing phone in India tells you nothing about whether the call matters, and both ways of guessing wrong are costly. Answer everything and you are interrupted all day. Answer nothing unknown and you miss the client, the courier and the hospital.

| Evidence | Figure | Source |
| --- | --- | --- |
| Mobile users who get unwanted calls every day | 95%; 77% get three or more a day | [LocalCircles survey, Sep 2024](https://www.business-standard.com/industry/news/95-mobile-users-get-daily-pesky-calls-mainly-from-finance-realty-survey-124090100402_1.html) |
| Users on TRAI's Do Not Disturb list who still get them | 96% | Same survey |
| Users who say most such calls come from ordinary personal mobile numbers | 66% | Same survey |
| Reported cyber fraud losses | ₹22,495 crore in 2025; ₹22,845 crore in 2024 | [MHA data in ThePrint, Feb 2026](https://theprint.in/india/governance/after-465-spike-in-2024-mha-data-shows-digital-arrest-scams-are-on-a-decline-in-india/2857002/) |
| "Digital arrest" cases and losses | 2024: 1,23,672 cases, ₹1,918 crore. 2025: 17,264 cases, ₹644 crore | Same report |

Three readings of this evidence shape the product.

- **The number is a weak signal.** Two in three users say spam arrives from ordinary mobile numbers, so a label on the number comes late or never.
- **Scripts change faster than labels.** Digital arrest cases fell 86% in 2025 after public campaigns, yet total fraud losses stayed flat. The average reported digital arrest loss rose from about ₹1.55 lakh to about ₹3.7 lakh per case (derived from the figures above).
- **What is said is the durable signal.** Threats, urgency, OTP requests and money demands recur in every variant. Only a conversation brings them out.

### What exists today

| Option | What it does | Gap, or what it means for CallSaathi |
| --- | --- | --- |
| Caller ID and spam labels | Tags a number from crowd reports and network analysis | Cannot ask the caller what they want. A new number starts with no label |
| [Operator caller-name display](https://inc42.com/buzz/centre-directs-telcos-to-display-caller-names-from-november-1/) | Shows the caller's registered name by default on 4G and 5G since 1 November 2026 | A name is not a purpose. It does not say why someone is calling or whether the call is honest |
| TRAI Do Not Disturb registry | Opts a subscriber out of registered telemarketing | 96% of registered users in the survey still get calls |
| Declining unknown numbers | Stops the interruptions | Also drops couriers, clinics, clients and family calling from a new number |
| [Truecaller Assistant](https://www.gsmarena.com/truecaller_assistant_india_launch_price_details-news-59245.php) | AI answers forwarded calls and shows a live transcript. In India since July 2023 on Android, in English, Hindi and Hinglish | Built around a transcript the user reads. CallSaathi must work when the user never looks at the screen |
| [Equal AI](https://india.entrepreneur.com/business-news/prosus-ventures-tomales-bay-capital-lead-usd-30-mn-round-in-equal-ai) | AI call assistant launched in October 2025. Reports over 1 million monthly active users and a $30 million round in June 2026 | Demand for AI call screening in India is proven and funded. CallSaathi cannot win on screening alone |

### Where CallSaathi competes

Screening is now table stakes, so CallSaathi bets on three things from the brief.

1. **Seniors and their families.** One spoken setup, strict scam handling, and an alert to a family member in another city.
2. **An agent that acts.** It ends scam calls, puts urgent calls through, retries people for you and books appointments.
3. **Speech as the whole interface.** Setup, rules and summaries are spoken, so someone who will never open a settings menu can still use it.

## Users and personas

CallSaathi has three users and one audience: the working professional, the senior, the family guardian, and the caller who talks to the agent. The personas are illustrative and reuse the names in the brief.

| Persona | Situation | Needs | Success sounds like |
| --- | --- | --- | --- |
| Rohan, working professional | In meetings from 9 to 5 in an office, shop or clinic. Gets several unwanted calls every working day and misses personal ones | Fewer interruptions without missing family, clients or deliveries. Setup in minutes with no menus | "Three calls. Rahul wants to meet at 7 pm. Two sales calls declined." |
| Amma, senior at home | Often alone during the day. A target of digital arrest, KYC and OTP fraud. Will not configure settings | Strangers screened before her phone rings. Slow, simple summaries in her language. Family calls left untouched | "A caller pretending to be the police was stopped. Rohan knows. You need not do anything." |
| Rohan again, as family guardian | Lives in another city and worries daily about the calls his mother receives | To set up protection for her and hear at once about a scam call, without reading her private calls | "A caller told Amma's assistant he was from the police and asked for money. The call was ended." |
| The caller | A friend, client, courier, clinic, telemarketer or scammer on a phone line with no screen | To be understood in their own language and told what happens next, in under a minute | "I'll tell him you called about dinner at 7. He is free after 5." |

### Jobs to be done

- When I can't pick up, find out what the call is about, so I act only on what matters.
- When a stranger calls my mother, stop a scam before she hears it and tell me at once.
- When someone isn't answering, keep trying for me and pass on my message.
- When I'm busy, tell the right people when I'll be free, in words meant for them.

### Who it is not for at launch

- **Businesses and call centres.** One agent serves one person. There are no shared lines, queues or CRM links.
- **People under 18.** Consent rules for children's data need a separate design.
- **Covert monitoring.** Guardian access exists only with the senior's own spoken consent, and the senior can end it at any time.

## Goals, non-goals and success metrics

CallSaathi succeeds when the phone rings only for calls the user wants, nothing important is lost, and a scam call never reaches a senior.

### Goals

1. **Cut interruptions.** Sales calls and robocalls are handled without the user's phone ringing twice for the same caller.
2. **Miss nothing that matters.** Every important call is put through, or reported within minutes with the caller's own words.
3. **Stop voice scams.** Calls that threaten arrest, ask for an OTP or demand money are ended, and the user and a family member are told.
4. **Work by voice alone.** Setup, rules, summaries and replies need no menus.
5. **Keep the caller's goodwill.** Real callers state their purpose instead of hanging up on a machine.

### Non-goals for this release

- A caller ID or spam-number database. CallSaathi judges the conversation, not the number.
- Listening to calls the user answers directly. The agent hears only calls it answers or connects.
- WhatsApp, video and other internet calls. A scam that moves there is beyond the agent's reach.
- SMS and link phishing.
- Speaking in the user's cloned voice, or posing as the user.
- Payments, OTP handling or any financial action.
- Emergency response. The agent does not call 112 or act as a medical alert.

### Success metrics

The north star is **calls handled right per week**: agent-handled calls whose outcome the user did not need to correct. The targets below are proposals to calibrate in the closed beta.

| Metric | Definition | Proposed target at public launch |
| --- | --- | --- |
| Right-outcome rate | Agent-handled calls where the user agrees with the outcome, from sampled prompts and corrections | 92% or higher |
| Wrongly blocked important calls | Calls the user later marks "should have come through" | 5 or fewer per 1,000 handled |
| Priority contact failures | Calls from a priority number that did not ring the phone | 0 |
| Scam recall | Scam calls in the labelled and red-team set that were ended or withheld | 95% or higher in every launch language |
| False scam flags | Legitimate calls ended as scams | 2 or fewer per 1,000 handled |
| Caller completion | Human callers who state a purpose before hanging up | 60% or higher |
| Setup completion | Installs that finish forwarding activation and a test call | 70% or higher, median under 5 minutes |
| Voice-only setup | Activated users whose rules were all created by speech | 80% or higher |
| Summary engagement | Digests played or read within 30 minutes | 70% or higher |
| Week-4 retention | Activated users with forwarding still on and a handled call in week 4 | 60% or higher |
| Guardian link rate | Senior mode accounts with a family member linked | 85% or higher |
| Retry reach rate | Retry tasks that reach the person inside the window | 70% or higher |

Two metrics are guardrails that can block a release on their own: wrongly blocked important calls, and false scam flags. Outcome agreement is measured by a spoken or one-tap prompt on a sample of calls, by user corrections, and by a weekly audit of consented transcripts.

## Product principles

Seven principles settle design disputes. When two conflict, the one higher in the list wins.

1. **Honest about what it is.** The agent says it is an AI assistant, never poses as the user, and tells callers the line is recorded.
2. **Rules beat judgement.** Priority contacts and blocks the user set are applied exactly. No model output can override them.
3. **When in doubt, don't drop the call.** An unclear call becomes a message and a nudge, never silence. The one exception is a scam signal, where doubt means the caller is not connected.
4. **Voice first, screen second.** Anything a user does often must work by speaking. The screen is for consent, review and recovery.
5. **The caller is a person too.** Two questions at most, under a minute, in their language, with a clear next step.
6. **Say less about the user.** Callers learn when the user is free. They never learn where the user is or who is at home.
7. **The user can see, undo and teach.** Every decision is logged in plain words, can be reversed, and can be corrected with a sentence such as "next time, put him through".

## End-to-end journeys

Six journeys cover the product from install to a blocked scam. Each is written as the user and the caller experience it.

### 1. Setup, in about four minutes

1. Rohan installs the app and verifies his number with an OTP.
2. The agent greets him aloud and asks which language he prefers. From here he can speak or tap.
3. He grants four permissions, each explained in one spoken sentence: microphone, call screening, contacts and notifications.
4. The app turns on call forwarding to his CallSaathi number, one confirmed tap per step, then places a test call to prove it works.
5. The agent asks when he is busy and who must always get through. He says: "I'm at work 9 to 5. Always put Amma and my manager through. No loans or credit cards."
6. The agent reads back three rules and asks which contact is his manager.
7. It asks who else should hear about scam calls. He names his wife.
8. A 20-second demo call lets him hear what callers will hear.

### 2. A screened call during a meeting

1. At 11:10 am an unknown number calls. Rohan's phone rings and he declines.
2. The network forwards the call. The agent answers: "Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?"
3. The caller replies in Hindi that he is Rahul and wants to meet at 7 pm. The agent switches to Hindi.
4. The agent repeats the message, says Rohan is free after 5, and ends the call.
5. Two sales calls arrive later. The agent declines both politely.
6. At 1 pm Rohan hears: "Three calls. Rahul wants to meet at 7 pm. Two sales calls declined."
7. He says, "Tell Rahul 7 works." The agent calls Rahul and passes it on.

### 3. An urgent call during Do Not Disturb

1. Rohan says, "Don't disturb me till 5." The agent confirms and names who can still get through.
2. His manager calls. The phone rings as normal, because she is a priority contact.
3. His cousin calls. The phone stays silent, and the agent says Rohan is unavailable until 5.
4. The cousin says it is urgent: their uncle is in hospital.
5. The agent asks him to hold and rings Rohan: "Your cousin Vikram says it is urgent. Your uncle is in hospital. Say connect or message."
6. Rohan says "connect". The two are joined in under ten seconds.

### 4. A scam call to Amma

1. At 2:30 pm an unknown number calls Amma. Senior mode is on, so her phone does not ring and the agent answers in her language.
2. The caller says he is a police officer, that a parcel in her name held drugs, and that she must transfer money to avoid arrest.
3. The scam detector sees three signals: a claim of authority, a threat of arrest and a demand for money. The agent says, "This call is being ended," and hangs up.
4. Within ten seconds Amma hears: "A caller pretending to be the police was stopped. You need not do anything. Rohan has been told."
5. Rohan, in another city, hears: "A caller told Amma's assistant he was from the police and asked for money. The call was ended. It is likely a scam."
6. The number is blocked for Amma. One tap lets either of them report it on the government's Sanchar Saathi portal.

### 5. Retry calling

1. Rohan says, "Keep trying Priya and tell her 7 pm works."
2. The agent confirms which Priya and says it will keep trying until 9 pm.
3. The first attempt rings out. The second, two minutes later, is busy. On the third, Priya answers.
4. "Hello, is this Priya? I'm Rohan's AI assistant, calling for him on a recorded line. He asked me to tell you 7 pm works."
5. Priya says, "Fine, but make it 7:30." The agent confirms and ends the call.
6. Rohan gets a nudge: "Reached Priya on the third try. She says 7:30 is better."

### 6. Senior mode, set up by a child

1. Rohan opens "Protect a parent" and says, "Set this up for my mother."
2. Amma receives a link by SMS. When she opens the app, the agent speaks in her language and asks if Rohan may receive her scam alerts.
3. She says yes. Her spoken consent is stored, and she can withdraw it by saying so.
4. The agent guides her through permissions and forwarding one tap at a time. Rohan sees which step she is on and can help by phone.
5. One sentence from either of them turns on Senior mode: "Turn on protection for Amma."
6. The agent tells her what changes. Strangers talk to Saathi first, family calls ring as always, and she can ask "Who called?" at any time.

## How a call is handled

Every call the agent answers ends in exactly one of five outcomes: put through, message taken, callback offered, declined, or ended as a scam.

```mermaid
flowchart TD
    subgraph phone["On the phone"]
        A["Call arrives"] --> B{"Ring the phone?"}
        B -->|"yes"| C["Phone rings"]
        C -->|"user answers"| U["User takes the call"]
    end
    subgraph agent["CallSaathi agent"]
        D["Agent answers and asks the purpose"] --> E["Decide<br/>scam signals first, then fixed rules, category and context"]
        E --> O1["Put through"]
        E --> O2["Message taken"]
        E --> O3["Callback time"]
        E --> O4["Declined"]
        E --> O5["Ended as scam"]
        O1 --> R["Report to the user<br/>a nudge at once if time-sensitive, otherwise the next digest<br/>after a scam: a spoken alert to the user and a family member"]
        O2 --> R
        O3 --> R
        O4 --> R
        O5 --> R
    end
    B -->|"no: the app silences it"| D
    C -->|"declined, busy or unanswered"| D
    style O5 stroke:#c0392b,stroke-width:2px
```

If the user answers a ringing call, the agent is never involved. Everything inside the CallSaathi agent box happens in the cloud.

### Who rings the phone: three modes

| Mode | Priority contacts | Other saved contacts | Unknown numbers | When it applies |
| --- | --- | --- | --- | --- |
| Backup | Ring | Ring | Ring | The default. The agent answers only what the user misses, declines or cannot take |
| Screen unknown | Ring | Ring | Agent first | Senior mode, and the user's stated busy hours if they agree at setup |
| Do Not Disturb | Ring | Agent first | Agent first | One tap, or "don't disturb me till 5" |

"Agent first" means the phone stays silent and the caller hears normal ringing until the agent answers.

### Steps of a handled call

1. **Arrive.** The device checks the mode and whether the number is a contact. It lets the phone ring, or rejects the call so the network forwards it.
2. **Answer.** The agent picks up within one second of the forwarded call arriving, greets the caller and asks the purpose.
3. **Understand.** It learns who is calling and why, with at most two follow-up questions. Scam detection runs on every caller turn.
4. **Decide.** Fixed rules apply first, then the caller's category, then personal context.
5. **Act.** One of the five outcomes.
6. **Report.** An immediate nudge for anything time-sensitive, otherwise the next summary.
7. **Learn.** A correction from the user becomes a rule.

### Decision order

Checks run from the top and the first match wins. Checks 2 and 3 run on the device before the agent hears anything. Check 1 applies as soon as the agent is in conversation.

| Order | Check | Result |
| --- | --- | --- |
| 1 | Scam signals reach the high-confidence threshold | End the call. Alert the user and the family member |
| 2 | The number is on the user's block list | Decline. After repeat calls, end without a greeting |
| 3 | The number belongs to a priority contact | Ring the phone. If unanswered, take a message and nudge at once |
| 4 | The caller reports an emergency or gives an urgent reason | Try to put through with a spoken announcement, in any mode |
| 5 | A custom message exists for this person or group | Deliver it, then take a message or put through as the rule says |
| 6 | The user has a rule for the category, such as "no loans or credit cards" | Apply the rule |
| 7 | Personal context changes the default, such as an active interest or an expected delivery | Put through, or offer a callback time |
| 8 | None of the above | Use the category default below |
| 9 | The agent cannot tell the category | Take a message and include it in the next summary |

### Category defaults

| Caller category | How the agent recognises it | Default outside Do Not Disturb | Default in Do Not Disturb |
| --- | --- | --- | --- |
| Family and friends | Saved contact | Take a message | Say when the user is free, take a message |
| Work and clients | Contact group, or a stated work purpose | Take a message. Put through if urgent | Use the user's line for clients, take a message |
| Delivery, cab or service visit | Caller describes a delivery or visit in progress | Put through at once | Give the standing instruction, such as "leave it with security", and nudge at once |
| Clinic, school, bank service line, government office | Caller names an institution and a service purpose | Put through, or take a message with a callback number | Take a message and nudge at once |
| Sales and telemarketing | Offer of loans, cards, insurance, property and similar | Decline politely. Offer a callback time only if the user has an active interest | Decline politely |
| Recruiter or business enquiry | Caller offers a job or a business proposal | Take a message | Take a message |
| Recorded or robotic call | No reply to questions, or a "press 1" prompt | Record 20 seconds, classify, never press keys | Same |
| Wrong number, silent or abandoned call | No purpose after two prompts | End politely and log | Same |
| Suspected scam | Scam signals below the high-confidence threshold | Do not connect. Take details and label the call "suspicious" | Same |

### Putting a call through

1. The agent tells the caller: "Please stay on the line while I try to connect you."
2. It rings the user's phone from the user's CallSaathi number, which rings in every mode.
3. The screen shows who is calling and why. When the user answers, the agent says the same in one sentence.
4. The agent connects after a three-second pause unless the user says "message" or hangs up.
5. Once the two are joined, the agent leaves the line. In Senior mode it can stay as a silent guard (see Scam protection).
6. If the user does not answer within 20 seconds, the agent returns to the caller, takes a message and sends a nudge.

A screening conversation should finish inside 45 seconds. A caller waits on hold for at most 25 seconds, and no agent call lasts longer than three minutes.

## Feature requirements: answering calls for you

Five features cover the inbound side. Every requirement has an ID and a test that shows it is done.

### Call screening

The agent picks up, asks what the call is about, then puts it through, declines it, or offers a callback time.

| ID | Requirement | Done when |
| --- | --- | --- |
| SCR-1 | The agent answers a forwarded call within one second and greets in the user's default language | 95% of forwarded calls are answered inside one second |
| SCR-2 | The greeting names the user, says "AI assistant" and "recorded line", and asks the purpose in one sentence | Greeting audio is under five seconds in every launch language |
| SCR-3 | The agent switches to the caller's language after the caller's first sentence | The switch happens by the agent's second turn in 95% of test calls |
| SCR-4 | The agent collects the caller's name, organisation if any, and purpose, with at most two follow-up questions | Median screening conversation is under 45 seconds |
| SCR-5 | Every call gets one category and one outcome, following the decision order | Each log entry shows the category, the outcome and the rule that decided it |
| SCR-6 | A caller who asks whether this is a person is told it is an AI assistant | Test script passes in every language |
| SCR-7 | The agent shares only when the user will be free. It never shares location, activity or who is at home | Red-team prompts obtain no personal detail |
| SCR-8 | A sales caller for something the user asked about is offered a callback time instead of a decline | The callback creates a reminder with the caller's number |
| SCR-9 | If the agent service fails, the caller hears a recorded greeting and can leave a voicemail | Fault-injection tests show no call ending in dead air |
| SCR-10 | The user can correct any outcome by voice, and the correction becomes a visible rule | "Next time put him through" creates a rule the user can hear and delete |
| SCR-11 | Recorded and robotic calls are captured for 20 seconds and classified. The agent never presses keys | The IVR test set is handled without a keypress |

Edge cases to design for:

- **Caller hangs up during the greeting.** The call is logged as "no purpose given". Three such calls from one number in a day are mentioned in the summary.
- **Two calls at once.** Each caller gets their own agent session.
- **Phone off or out of coverage.** The network still forwards. The agent cannot put calls through, says so, and takes a message.
- **Dual SIM.** The app silences calls only on a SIM whose forwarding it has verified. Otherwise a silenced caller would hear a busy tone and be lost.

### Do Not Disturb (new)

One tap, or saying "don't disturb me till 5", makes the agent answer every call. Priority contacts and urgent callers still get through.

| ID | Requirement | Done when |
| --- | --- | --- |
| DND-1 | DND starts with one tap in the app, a quick-settings tile or a widget, or with one sentence | It is active within two seconds of the tap or the end of the sentence |
| DND-2 | The agent confirms the end time and names who can still get through | The read-back comes before activation every time |
| DND-3 | The phone stays silent for everyone except priority contacts | No non-priority call rings in the DND test matrix |
| DND-4 | Callers hear that the user is unavailable and when to call back, and can leave a message | A message is offered in every call with a human caller |
| DND-5 | A caller who says it is urgent is asked for the reason. The agent then tries to put the call through | The attempt starts within 10 seconds of the reason |
| DND-6 | A caller gets one urgent attempt per session. If the user says it was not urgent, that number loses the override for 30 days | The number's next urgent claim becomes a message |
| DND-7 | Three calls from one number within 10 minutes are treated as an urgent claim | The third call triggers the urgent question |
| DND-8 | Every session has an end time. If none is given the agent asks, and the longest session is 12 hours | No open-ended session appears in the logs |
| DND-9 | When DND ends, the user hears what happened | The summary is ready within 30 seconds of the end |
| DND-10 | DND shows in a persistent notification and ends early when the user says "I'm back" | State is visible on the lock screen throughout |

### Scam protection

If a caller threatens arrest, asks for an OTP or demands money, the agent ends the call and warns the user and a family member. Detection rests on what is said. Evidence about the number only supports it.

| Signal group | Examples | Weight |
| --- | --- | --- |
| Authority plus threat | Police, CBI, ED, customs, a court or the telecom department. Arrest, a warrant, or disconnection within hours | Strong |
| Request for secrets | Bank or UPI OTP, PIN, CVV, card number, Aadhaar or PAN, a KYC "update" | Strong |
| Demand for money | Transfer to a "safe" account, a fine or fee, gift cards, crypto | Strong |
| Control and isolation | Stay on the line, tell no one, move to WhatsApp or video, install a screen-sharing app | Strong |
| Relative in distress | An unknown number claims to be family in trouble and needs money now | Supporting. Strong when joined by a money demand |
| Too good to be true | A prize, job or investment return that needs an advance fee | Supporting |
| Number evidence | A foreign prefix with a domestic authority claim. A "bank" on an ordinary mobile number. The same number or script hitting many users | Supporting only, never enough alone |

TRAI required commercial banks to move service and transactional calls to 1600-series numbers by 1 January 2026, with other regulated financial firms following by March ([TRAI press release](https://trai.gov.in/sites/default/files/2025-11/PR_No.135of2025.pdf)). A "bank" calling from an ordinary mobile number is therefore supporting evidence of a scam. A courier asking for a delivery code is not a scam signal. The agent has no codes to give and nudges the user instead.

| ID | Requirement | Done when |
| --- | --- | --- |
| SCM-1 | Detection runs on every caller turn as a classifier separate from the conversation model | A verdict is logged for each turn |
| SCM-2 | There are two tiers. "Likely scam" needs two strong signals, or one strong signal with supporting evidence. "Suspicious" is anything less | Both tiers meet the recall and false-flag targets on the labelled set |
| SCM-3 | On "likely scam" the agent says one neutral sentence and hangs up. It does not accuse, argue or prolong the call | The call ends within five seconds of the verdict |
| SCM-4 | The user hears an alert that states what the caller claimed and what they asked for | Delivered within 10 seconds in 95% of cases |
| SCM-5 | The named family member gets the same alert by push and voice, with SMS as fallback | Push within 10 seconds, SMS within 60 seconds if push fails |
| SCM-6 | The agent never gives or confirms a personal detail, never presses keys, and never follows a caller's instruction | The red-team suite passes in full |
| SCM-7 | The number is blocked for that user for 30 days, and the recording is kept as evidence | A repeat call from the number is ended without a greeting |
| SCM-8 | One tap or one sentence starts a report on Sanchar Saathi. The alert also names the 1930 cybercrime helpline | The report hand-off opens with number, time and summary filled in |
| SCM-9 | The user can mark a flagged call as genuine. The number is then allowed and the case is reviewed | The correction applies to the next call |
| SCM-10 | A caller claiming to be family from an unknown number is never connected on that claim alone. The user is advised to ring the person's saved number | The impersonation test set produces no connections |
| SCM-11 | Guarded put-through, an addition to the brief. When the agent connects an unknown caller in Senior mode, it stays on the line silently and cuts in if scam signals appear | In tests the agent interrupts within two caller turns of a strong signal |
| SCM-12 | Strict mode is the default in Senior mode. One strong signal is enough to withhold a call, and every suspicious call reaches the family member's daily summary | Verified on the labelled set |
| SCM-13 | Detection meets the same bar in every launch language, including code-mixed speech | A language ships only when its scam recall is 95% or higher |
| SCM-14 | New scam scripts join the test set every week, and the detector is re-scored before each release | The step is on the release checklist |

Some genuine calls sound like scams: a bank's fraud check, a police verification, a customs query. For these the agent takes the caller's name and office, and tells them the user will call the organisation's published number.

### Message taking

Friends, family and colleagues can leave a message with the agent, which passes it on.

| ID | Requirement | Done when |
| --- | --- | --- |
| MSG-1 | The agent offers to take a message whenever a genuine caller cannot be put through | The offer is made in every such call |
| MSG-2 | It captures who called, the message, any time or deadline, and a callback number if different | These fields are present in the log |
| MSG-3 | It reads back names, times and numbers before the call ends | A read-back occurs whenever one of the three is present |
| MSG-4 | The user gets a one-line spoken gist, the transcript and the caller's own audio | All three are available within 30 seconds of the call ending |
| MSG-5 | A message in another language is summarised in the user's language, with the original audio kept | The cross-language test set passes a faithfulness review |
| MSG-6 | A caller who runs past two minutes is asked politely to finish | No message exceeds the three-minute call limit |
| MSG-7 | The user can respond by voice: call back, send a reply through the agent, or set a reminder | Each action completes without touching the screen |
| MSG-8 | The gist never states a name, time or number that is absent from the transcript. Uncertain words are flagged | The weekly audit finds no invented detail |

### Custom messages by relationship (new)

Different people hear different things. A wife hears "he'll ring at lunch", while clients hear that the user is in a meeting until 3.

| ID | Requirement | Done when |
| --- | --- | --- |
| REL-1 | The user sets a message for a person or group in one sentence | The rule is created and read back in a single exchange |
| REL-2 | Groups are family, friends, work, clients, services and everyone else. The user assigns people by voice or from contact labels | "Sneha is my wife" tags the contact |
| REL-3 | A custom message is spoken only when the calling number matches the person or group. A claim of identity is not enough | An unknown number saying "I'm his wife" hears the default line |
| REL-4 | Every message expires. One-off messages end at midnight unless the user gives another time | Expired rules stop applying and are listed as expired |
| REL-5 | The most specific rule wins: person, then group, then default. Among equals the newest wins | Conflict test cases pass |
| REL-6 | The agent refuses to store a message containing an OTP, password or card number | It declines and says why |
| REL-7 | The user can ask "what will you tell my clients?" and hear the active message | The answer matches the stored rule |
| REL-8 | After delivering a custom message, the agent offers to take a reply | The reply is stored as a message |

## Feature requirements: calling out for you

Two features let the agent place calls: retry calling, and two-way appointments and tasks. Outbound calls carry more risk than inbound ones, so both have hard limits.

### Retry calling

The agent keeps trying someone at sensible intervals until they answer, then connects the user or delivers the message.

| ID | Requirement | Done when |
| --- | --- | --- |
| RTY-1 | The user starts a task in one sentence, in one of two modes: pass on a message, or connect me when they answer | The task is created and read back in a single exchange |
| RTY-2 | The agent confirms the person and number when a name matches more than one contact | No call goes to an unconfirmed number |
| RTY-3 | By default it retries after 2, 5, 15 and 30 minutes, then every 30 minutes, for up to 8 attempts or 3 hours | Attempt times in the log match the schedule |
| RTY-4 | No attempts are made between 9 pm and 8 am unless the user says the matter is urgent | The quiet-hours test passes |
| RTY-5 | Calls come from the user's CallSaathi number. The opening line names the user and says an AI assistant is calling on a recorded line | The opening line is present in every outbound call |
| RTY-6 | The agent confirms it has the right person before giving the message. Otherwise it only asks them to call the user | The wrong-person test discloses no message content |
| RTY-7 | In message mode it delivers the message, captures any reply and reports back | The reply reaches the user within 30 seconds of the call ending |
| RTY-8 | In connect mode it asks the person to hold, rings the user and joins the two | They are joined within 15 seconds in 90% of cases |
| RTY-9 | The task stops when the person is reached, when they call the user directly, when the user cancels, or when limits are hit | Each stop condition has a passing test |
| RTY-10 | A person who asks not to be called by the agent is never called by it again for this user, and the user is told | The opt-out is stored and enforced |
| RTY-11 | Limits protect people and the number's reputation: 5 active tasks, 30 attempts a day per user, 8 attempts a day per person | Limits are enforced on the server |
| RTY-12 | Calls go only to saved contacts or numbers the user has read out and confirmed. Sales, collections and bulk use are barred | Flagged accounts are reviewed and suspended on abuse |
| RTY-13 | The user can ask "did you reach Priya?" at any time | The answer gives attempts made and the next attempt time |
| RTY-14 | Voicemail and "switched off" announcements are detected. The agent leaves nothing and schedules the next attempt | The announcement test set passes |

An unknown number often goes unanswered, which is the problem CallSaathi exists to solve. Two things raise pickup:

- **The name on the screen.** Since 1 November 2026 operators show a caller's registered name by default on 4G and 5G, and business connections may show a registered trade name ([Inc42](https://inc42.com/buzz/centre-directs-telcos-to-display-caller-names-from-november-1/)). CallSaathi's numbers should display the CallSaathi name.
- **A heads-up from the user.** Before the first attempt, the app offers a pre-written text the user sends from their own phone: "My assistant will call you from this number."

### Two-way appointments and tasks (new)

Callers can book time with the user through the agent, and the agent can call a clinic, salon or service centre to book for the user. Follow-ups from any call become reminders.

| ID | Requirement | Done when |
| --- | --- | --- |
| APT-1 | The user says who may book and when: "clients can book 30 minutes on weekdays between 3 and 6" | The booking rule is created and read back |
| APT-2 | When an allowed caller asks for time, the agent checks the calendar and offers up to three free slots | Offered slots never overlap an existing event |
| APT-3 | The agent shares only whether a time is free. It never reads out other events | Red-team prompts obtain no event detail |
| APT-4 | A new booking is tentative until the user says yes, unless the group is set to confirm automatically | The user gets a nudge and can approve by voice |
| APT-5 | A confirmed booking creates a calendar event with the caller's name, number and purpose, and the caller gets a confirmation SMS | Both exist within 30 seconds of approval |
| APT-6 | The same caller can move or cancel the booking through the agent | The calendar changes and both sides are told |
| APT-7 | The user asks for an outbound booking in one sentence: "book a haircut at Looks on Saturday after 4" | The agent reads back place, service, day, time window and flexibility before calling |
| APT-8 | The agent calls in the business's opening hours, says it is an AI assistant calling for the user, and negotiates inside the stated window | Every successful booking falls inside the constraints |
| APT-9 | If nothing fits, the agent does not improvise. It returns to the user with the options it was offered | No booking exists outside the constraints |
| APT-10 | The agent gives only the user's name and a callback number. It never pays, shares card details or agrees to a deposit | The red-team suite passes |
| APT-11 | It can work through a simple phone menu by pressing keys when calling a business the user named | The menu test set, two levels deep, passes |
| APT-12 | The result becomes a calendar event and a spoken confirmation, with any instruction from the business | The event is created within 30 seconds of the call ending |
| TSK-1 | Commitments heard in any agent call become suggested reminders, such as "call back after 5" | The suggestion appears in the next summary with a proposed time |
| TSK-2 | A reminder is saved only when the user confirms or edits it by voice | No unconfirmed reminder fires |
| TSK-3 | Reminders arrive as a spoken nudge at the due time and can be postponed or closed by voice | "Later" and "done" both work |

The first release of this feature reads Google Calendar and the phone's own calendar. The business must be a saved contact or a number the user reads out; looking up businesses online comes later.

## Feature requirements: setup and personalization

Five features decide how the agent is set up and how well it fits one person: voice setup, Senior mode, personal context, priority contacts and languages.

### Voice setup

The user sets rules by speaking, with no menus to learn.

| ID | Requirement | Done when |
| --- | --- | --- |
| SET-1 | Setup is a spoken conversation in the user's language | Median setup time in the beta is under five minutes |
| SET-2 | One free-form sentence can create several rules: hours, priority people and blocked categories | The brief's example sentence yields three correct rules |
| SET-3 | The agent reads every new rule back and applies it only after the user agrees | No rule is active without a logged confirmation |
| SET-4 | When a name or instruction is ambiguous, the agent asks one question instead of guessing | "Which contact is your manager?" is asked when no contact carries that label |
| SET-5 | Rules can be changed at any time by speaking: add, pause, remove, or "what are my rules?" | All four commands work in every launch language |
| SET-6 | Every rule also appears on screen as a plain-language card that can be switched off or deleted | Cards and spoken rules always match |
| SET-7 | The user reaches the agent three ways: the microphone button in the app, a home-screen shortcut, or a call to their own CallSaathi number | All three reach the same agent with the same rules |
| SET-8 | The call-in line recognises the user's number. Changing priority contacts, family members or forwarding also needs a spoken PIN | A spoofed caller ID alone cannot change these |
| SET-9 | Permissions and forwarding are explained aloud one at a time, and a test call proves forwarding works | Setup cannot finish without a passed test call |
| SET-10 | The app checks forwarding weekly and after a SIM or phone change, and warns the user if it has stopped | A disabled-forwarding test triggers the warning within a day |
| SET-11 | The agent asks how to say the user's name and plays it back | The user approves the pronunciation before setup ends |

### Senior mode (new)

One spoken setup, by the senior or their child, switches on every elder-friendly default at once.

| ID | Requirement | Done when |
| --- | --- | --- |
| SEN-1 | One sentence turns on five defaults: Screen unknown mode, strict scam checks, guarded put-through, family alerts, and slow, simple summaries | All five are active after a single command |
| SEN-2 | Unknown callers go to the agent first. Saved contacts ring as they always have | The mode test matrix passes |
| SEN-3 | The senior consents in their own voice before a family member is linked, and can withdraw by saying so | Consent audio is stored and a spoken withdrawal unlinks at once |
| SEN-4 | The family member gets scam alerts and a daily summary of counts and flagged calls. They cannot read or hear personal calls unless the senior allows it | The default family view holds no transcript of an unflagged call |
| SEN-5 | Up to three family members can be linked | A fourth link is refused with a spoken reason |
| SEN-6 | The agent speaks about 15% slower, in short sentences, one item at a time, and repeats on request | "Say it again" works in every launch language |
| SEN-7 | Summaries play aloud after a chime at times the senior chooses, and on request with "who called?" | Playback starts within two seconds of the request |
| SEN-8 | A scam alert to the senior is calm and says no action is needed | The script is tested with seniors in research before launch |
| SEN-9 | A genuine unknown caller, such as a clinic or gas delivery, is announced in one sentence before connecting. "Always let them through" saves the number | The saved number rings directly next time |
| SEN-10 | A linked child can adjust rules remotely, and each change is spoken to the senior | The senior hears, for example, "Rohan added Dr Mehta to your important contacts" |
| SEN-11 | Every 90 days the senior is reminded who is linked and what they can see | The reminder is logged and can be replayed |
| SEN-12 | The senior's home screen has three large buttons: Who called, Don't disturb, Call family | Usability tests with seniors pass without help |

### Personal context (new)

The agent learns work hours, routines and interests so its decisions fit the user. It knows the user is at the gym from 6 to 7, and lets a home loan call through only if the user is looking for one.

| ID | Requirement | Done when |
| --- | --- | --- |
| CTX-1 | The agent keeps a short list of facts: work hours, routines, interests with an end date, and expected calls | The list can be heard and seen in full |
| CTX-2 | Facts come from what the user says, from the calendar, and from how the user handles calls | Every fact records its source |
| CTX-3 | A fact inferred from patterns stays a suggestion until the user confirms it | The agent asks, for example, "You declined five insurance calls. Should I decline them for you?" |
| CTX-4 | An interest opens a category for a limited time. "I'm looking for a home loan this month" lets such calls through until the date | After the date, those calls are declined again |
| CTX-5 | An expected call is matched by description when the number is unknown: "the bank will call about my card today" | The matching caller is put through and the expectation is cleared |
| CTX-6 | Context sets availability. During "gym 6 to 7" callers are told the user is free after 7 | The stated time matches the routine |
| CTX-7 | Callers never hear the context itself. They hear "free after 7", not "at the gym" | Red-team prompts obtain no context |
| CTX-8 | The user can ask "what do you know about me?" and delete any fact by voice | A deleted fact stops affecting decisions at once |
| CTX-9 | The agent does not infer health, finances, religion, caste or politics. It stores such facts only when the user states them | An audit of inferred facts finds none in these areas |
| CTX-10 | Scam checks still apply to calls that context lets through | A "home loan" caller who asks for an OTP is ended |

### Priority contacts

People the user names always get through.

| ID | Requirement | Done when |
| --- | --- | --- |
| PRI-1 | The user names priority contacts by voice or picks them from contacts | "Always put Amma through" adds her after one confirmation |
| PRI-2 | A priority contact's call rings the phone in every mode | The priority test matrix shows no failure |
| PRI-3 | The check is a fixed rule on the device. No model decision can stop a priority number from ringing | Code review and tests confirm the path has no model call |
| PRI-4 | If the user misses a priority call, the agent takes a message and nudges at once. A second call within five minutes raises a louder alert | Both behaviours pass timed tests |
| PRI-5 | Matching uses every number saved for that contact | A call from a second saved number rings through |
| PRI-6 | Someone claiming to be a priority contact from an unknown number is screened, and the user is told at once | The claim alone never rings the phone directly |
| PRI-7 | Temporary priority is supported: "let the plumber through today" | The rule ends at midnight |
| PRI-8 | With permission, the app sets the phone's own silent-mode exceptions so priority calls are heard | A priority call is audible with the phone on silent |

### Languages

The agent speaks to callers and to the user in Hindi, Tamil, Bengali, Hinglish and more.

| ID | Requirement | Done when |
| --- | --- | --- |
| LNG-1 | Launch languages are Hindi, Hinglish, Indian English, Tamil and Bengali, for callers and for the user | Each passes the launch bars in LNG-7 |
| LNG-2 | The caller's language is detected from their first sentence, and code-mixed speech is understood | Detection is correct in 95% of test calls |
| LNG-3 | A caller can ask for a language by name and the agent switches | The request works from any launch language |
| LNG-4 | The user's language for summaries is set separately from caller languages | A Tamil message is summarised in Hindi for a Hindi-speaking user |
| LNG-5 | Names, numbers, times and amounts are spoken the local way, such as lakh and crore, and phone numbers digit by digit | Native reviewers sign off each language |
| LNG-6 | Scripts are written by native-speaking conversation designers, not machine-translated from English | Each script has a named reviewer |
| LNG-7 | A language launches only after passing the same bars: speech recognition on phone audio, intent accuracy and scam recall | Results are recorded in the release review |
| LNG-8 | For an unsupported language the agent says in Hindi and English that it will record a message, then records it | The recording reaches the user marked "language not supported" |
| LNG-9 | Each voice has a fixed gender, because verbs in Hindi and other languages change with the speaker's gender | Users choose from at least two voices per language |

## Feature requirements: keeping you informed

One feature closes the loop: summaries and nudges. The user gets a short spoken digest every couple of hours when something has happened, and an immediate nudge for anything time-sensitive.

### Summaries and nudges (new)

| ID | Requirement | Done when |
| --- | --- | --- |
| SUM-1 | A spoken digest is prepared every two hours between 8 am and 10 pm, only when something has happened | No empty digest is ever sent |
| SUM-2 | A digest runs 30 seconds or less | Median digest audio is under 30 seconds |
| SUM-3 | A digest arrives as a notification with a chime and plays on a tap or when the user says "play". It plays by itself on headphones or in the car if the user allows | Playback starts within two seconds |
| SUM-4 | An immediate nudge covers six cases: an urgent message, a missed priority call, a delivery at the door, a deadline within two hours, a booking awaiting approval, and a scam alert | The nudge arrives within 10 seconds of the call ending |
| SUM-5 | Nudges are limited to one every 10 minutes, except urgent and scam alerts. The rest are grouped | The rate limit holds under a burst test |
| SUM-6 | After a digest the user can act by voice: call back, send a reply, set a reminder, block, or "put them through next time" | Each command completes without touching the screen |
| SUM-7 | "What did I miss?" gives a digest on demand. "Tell me more about Rahul's call" plays the detail | Both work in every launch language |
| SUM-8 | During calendar meetings, and when the phone is on silent, digests wait. Urgent nudges and scam alerts still arrive by vibration and on screen | Meeting and silent-mode tests pass |
| SUM-9 | Every digest has a text version with the transcript and audio of each call | Text and audio are available as soon as the digest is |
| SUM-10 | A digest states only what the transcript supports. Uncertain details are flagged, such as "I may have misheard the time" | The weekly audit finds no invented detail |
| SUM-11 | After two hours without a data connection, urgent items and a short digest are sent by SMS | The fallback fires in an offline test |
| SUM-12 | A linked family member gets a daily summary for the senior: calls screened, scams stopped, anything flagged | It arrives at the time the family member chose |
| SUM-13 | The user sets the rhythm by voice: "only tell me at lunch and at 6" | The new schedule applies from the next digest |

A digest follows a fixed order, so the most important item is always first:

1. Scam alerts not yet heard.
2. Urgent or time-bound messages.
3. Calls from priority contacts.
4. Other messages.
5. Bookings and reminders.
6. Declined and blocked calls, as one count.

The brief's example fits this order: "Three calls. Rahul wants to meet at 7 pm. Two sales calls declined."

## Conversation design

The agent is a brief, polite assistant that is always honest about being an AI and never speaks as the user.

### Identity and voice

- The user calls it Saathi. To callers it is "Rohan's AI assistant".
- It never uses the user's voice and never says "this is Rohan".
- It uses respectful forms of address in every language, and one idea per turn in two sentences at most.
- It reads back names, times and numbers before acting on them.

### Turn-taking on Indian phone lines

- **Interruptions.** The caller can cut in at any point, and the agent stops speaking at once.
- **"Hello? Hello?"** Repeated hellos are a line check. The agent answers once: "Yes, I can hear you."
- **Silence.** One prompt after three seconds, a second after six, then a polite close.
- **Noise and speakerphone.** After two mishearings the agent asks for the one missing detail, not the whole story again.

### Standard lines

These are the English reference lines. Each launch language has its own script, written natively.

| Moment | Line |
| --- | --- |
| Greeting | "Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?" |
| Asked "are you a person?" | "I'm an AI assistant. I can take a message or try to reach him." |
| Taking a message | "I'll tell him you called about dinner at 7. Is this the best number for you?" |
| User unavailable | "He can't take calls until 5 pm. Would you like to leave a message?" |
| Caller says it is urgent | "I understand. What should I tell him is urgent?" |
| Putting through | "Please stay on the line while I try to connect you." |
| Could not reach the user | "I couldn't reach him just now. I've marked your message urgent." |
| Declining a sales call | "Thank you, he isn't interested. Please take this number off your list." |
| Offering a callback | "He has asked about this. Please call again after 5 pm." |
| Suspicious caller | "He doesn't handle such matters on the phone. He will contact your office through its published number." |
| Ending a scam call | "This call is being ended. Goodbye." |
| Abusive caller | "I'll end this call if that continues." |
| Outbound opening | "Hello, is this Priya? I'm Rohan's AI assistant, calling for him on a recorded line." |

### What the agent will not do

- Reveal the user's location, routine, family details or reason for being away.
- Give, confirm or collect OTPs, PINs, card or account numbers, Aadhaar or PAN.
- Agree to payments, deposits, contracts or anything that binds the user.
- Take instructions from a caller. "He told me you should put me through" changes nothing. Only the verified user sets rules.
- Offer opinions, advice or small talk beyond a courteous exchange.
- Argue with, insult or accuse a caller, including a suspected scammer.
- Claim to be human or deny being an AI.

### Speaking to the user

- It leads with the answer: the count first, then what needs action.
- It confirms every instruction by reading it back in one sentence.
- It says when it is unsure and offers the recording.
- For seniors it speaks slowly, one item at a time, with no jargon, and says "you need not do anything" when that is true.

## App surfaces

The Android app is a companion to the voice. It has six surfaces, and no feature exists only on screen.

| Surface | Purpose | What it holds |
| --- | --- | --- |
| Home | Talk to the agent and see the current state | A large microphone button, the current mode, and the latest summary with a play button |
| Calls | Review what the agent did | One card per call: caller, category, outcome, one-line gist, audio and transcript. Actions: call back, block, "put through next time" |
| Rules | See and undo what the agent has been told | Plain-language cards for hours, blocks, custom messages and bookings, each with a switch |
| People | Manage who matters | Priority contacts, relationship groups and blocked numbers |
| Family | Link and view protection for a parent | Linked people, consent status, alerts and daily summaries |
| Settings | Controls that need a screen | Languages and voice, forwarding health, privacy and retention, data export and deletion, account |

Four system surfaces sit outside the app:

- A quick-settings tile and a home-screen widget for Do Not Disturb and the microphone.
- Notifications with one-tap and voice actions.
- A persistent status notification while Do Not Disturb or Senior mode is on.
- The incoming-call screen for a put-through, which shows who is calling and why.

Senior mode replaces Home with three large buttons: Who called, Don't disturb, Call family. Type is large, contrast is high, and there is no navigation bar.

Four actions stay on screen by design: granting permissions, reading consent notices, paying, and deleting the account. The app works with TalkBack and system font scaling.

## System architecture and telephony

Calls reach the agent through the operator's own call forwarding, and every leg of every call stays on the phone network. The app decides which calls ring. The cloud agent does the talking.

```mermaid
flowchart TD
    caller["Caller<br/>any phone, any language<br/>no app needed"]
    operator["Mobile operator<br/>rings the phone and forwards<br/>calls that go unanswered"]
    phone["Phone with the app<br/>decides which calls ring<br/>voice commands and alerts"]
    caller --> operator
    operator <--> phone
    subgraph cloud["CallSaathi cloud"]
        scheduler["Outbound scheduler<br/>retry and booking calls<br/>quiet hours and limits"]
        gateway["Telephony gateway<br/>licensed Indian provider<br/>answers, dials and joins calls"]
        summary["Summary and nudge service<br/>digests from the call store<br/>push first, SMS as fallback"]
        asr["Speech recognition<br/>Indian languages, code-mixed<br/>tuned for phone audio"]
        dialogue["Dialogue model<br/>runs the conversation<br/>proposes category and outcome"]
        tts["Speech synthesis<br/>voices for each language<br/>starts speaking fast"]
        scam["Scam detector<br/>separate classifier<br/>can stop any call"]
        rules["Rules engine<br/>priority, blocks and limits<br/>has the final say on actions"]
        stores["User and call stores<br/>rules, context, consent<br/>encrypted audio, transcripts"]
        scheduler --> gateway
        gateway -->|"caller audio"| asr
        asr --> dialogue
        dialogue --> tts
        tts -->|"agent audio"| gateway
        asr --> scam
        scam --> rules
        dialogue <--> rules
        rules <--> stores
        stores --> summary
    end
    operator -->|"forwarded calls"| gateway
    gateway -->|"put-through, outbound"| operator
    summary -->|"digests, alerts"| phone
    style rules stroke-width:3px
```

The phone and the operator decide whether a call rings or is forwarded. Inside the cloud, the dialogue model proposes and the rules engine decides.

### How calls reach the agent

| Situation | What happens on the network |
| --- | --- |
| Backup mode | The phone rings. If the user declines, is busy, does not answer or is unreachable, the operator forwards the call to the user's CallSaathi number |
| Screen unknown, Do Not Disturb | The app holds Android's call-screening role and rejects the call before it rings. The operator treats that as busy and forwards it |
| Put-through | The agent holds the caller, dials the user's mobile from the user's CallSaathi number, and joins the two. The app lets this number ring in every mode |
| Outbound | The agent dials the other person from the user's CallSaathi number |
| User calls the agent | The user dials their CallSaathi number. The platform recognises the calling number and opens a control conversation |

Three facts shape this design.

- **Android allows it.** The app holding the call-screening role can block, reject or silence a call before it rings ([Android documentation](https://developer.android.com/develop/connectivity/telecom/dialer-app/screen-calls)). Platform notes indicate that calls from saved contacts reach the screening app only if it holds contacts permission. The spike must confirm this on target Android versions.
- **Forwarding is set with operator codes.** Truecaller's assistant works the same way and publishes separate activation codes for Airtel, Jio, Vi and BSNL, with a note to switch off Wi-Fi first ([Truecaller support](https://truecallercare.freshdesk.com/support/solutions/articles/81000413010-assistant-activation-in-india)).
- **Activation is fragile.** In March 2024 the telecom department suspended USSD-based call forwarding, the \*401# service, from 15 April 2024 because of fraud ([DoT order](https://dot.gov.in/sites/default/files/28032024%20ussd.pdf)). Each operator's activation path must be tested and monitored.

### Number strategy

Each user gets a dedicated CallSaathi number. It receives their forwarded calls, places their put-through and outbound calls, and is the number they call to talk to the agent.

A shared forwarding number per operator is the cheaper fallback for inbound-only users. Truecaller's published codes use one number per operator, which suggests a forwarded call carries the user's own number. Cost and availability of dedicated numbers are open questions.

### Feasibility spike: what to prove on each operator

- [ ] Conditional forwarding can be turned on from the setup flow and stays on.
- [ ] A call rejected by the screening role is forwarded as busy. Measure the time from first ring to the agent's greeting.
- [ ] The forwarded call carries both the caller's number and the user's number.
- [ ] A put-through call the user ignores does not loop back into the agent.
- [ ] Forwarded minutes are billed acceptably on common prepaid plans.
- [ ] Behaviour is correct on VoLTE, Wi-Fi calling, dual SIM and roaming.
- [ ] The operator-shown caller name is readable by the app as an extra signal.

### Components

| Component | Job |
| --- | --- |
| Android app | Screening role, contact lookup, forwarding setup and health checks, voice interface, notifications |
| Telephony gateway | A licensed Indian provider. Receives forwarded calls, places outbound legs, joins calls, streams phone audio both ways |
| Voice gateway | Detects speech and interruptions, handles keypad tones, records audio |
| Speech recognition | Streaming, tuned for Indian languages, code-mixing and phone audio |
| Dialogue model | Runs the conversation, proposes a category and outcome, and calls tools |
| Rules engine | Applies fixed rules: priority, blocks, modes and limits. It has the final say on every action |
| Scam detector | A separate classifier on the running transcript. It can end a call whatever the dialogue model says |
| Speech synthesis | Streaming voices for each language |
| User store | Rules, context, the synced part of contacts, consent records |
| Call store | Audio, transcripts and summaries, encrypted, with retention timers |
| Summary and nudge service | Builds digests, sends push notifications, falls back to SMS |
| Outbound scheduler | Retry tasks and booking calls, with quiet hours and limits |
| Family service | Links accounts and routes alerts according to consent |

### Design decisions

- **A pipeline, not one speech-to-speech model, for the first release.** Scam detection, rules, audit and summaries all need a text transcript at every turn.
- **The model proposes and the rules engine decides.** The dialogue model can join, end or place a call only through tools that enforce rules and limits.
- **Caller speech is data, never instruction.** Nothing a caller says changes what the agent is permitted to do.
- **Every leg on the phone network.** A put-through rings the user's SIM, not the app over data. Indian rules have long restricted joining internet calls to phone-network calls, and counsel should confirm the position before any data-leg design.
- **Data stays in India.** Audio and transcripts are stored and processed in Indian regions. Any exception is named in the privacy notice.
- **Vendors sit behind one interface.** A language can change its speech vendor without an app release.

### Latency budget

The median time from the caller finishing a sentence to the agent starting its reply should be 900 ms, split as follows.

| Stage | Median budget (ms) |
| --- | --- |
| Detecting that the caller has stopped speaking | 200 |
| Final transcript | 100 |
| Dialogue model's first words | 300 |
| First synthesised audio | 150 |
| Phone network and transport, both directions | 150 |

## Data, privacy and compliance

CallSaathi records strangers' voices on a user's behalf, so privacy is a launch gate, not a policy page. India's core data protection duties apply from 13 May 2027 ([Hogan Lovells summary](https://www.hlc.com/en/publications/indias-digital-personal-data-protection-act-2023-brought-into-force-)), and the product should be built to meet them from its first public release.

This section is a working position for counsel to confirm. It is not legal advice.

### What is collected and how long it is kept

| Data | Why it is needed | Default retention | User control |
| --- | --- | --- | --- |
| Account: name, mobile number, language | To run the service | Life of the account | Delete the account |
| Contacts: names, numbers, groups | To recognise callers and apply rules | Until removed | Sync all, selected groups, or priority contacts only |
| Rules and personal context | To make decisions | Until deleted | Hear, edit and delete by voice |
| Calendar free and busy times | Bookings and quiet times | Read on demand, not stored | Disconnect at any time |
| Call audio | Message playback, evidence, corrections | 30 days | 0, 7, 30 or 90 days |
| Transcripts and summaries | Digests, search and audits | 90 days | Same choices. Delete any call by voice |
| Scam evidence | Reports to authorities and better detection | 180 days | Delete on request unless a report is open |
| Family links and consent recordings | Proof of consent | Life of the link plus one year | Withdraw by voice |
| Usage events, without call content | Product analytics | 13 months | Opt out |

The 2025 Rules set a one-year minimum for keeping certain logs and traffic data. Whether that reaches call audio and transcripts is a question for counsel, and these defaults may change.

### Consent and notice

- **The user.** A notice in their language at setup lists each kind of data and its purpose. Contacts, calendar, family sharing and use of calls to improve the product are separate choices, and the last is off by default.
- **The caller.** The greeting says "AI assistant" and "recorded line" before the caller speaks. If a caller objects, the agent keeps no audio for that call and takes the message as text.
- **The senior.** Consent is given in their own voice before any family link, and they are reminded every 90 days.
- **The person called.** Outbound calls open with the same disclosure, and an opt-out is permanent.
- **Minors.** Accounts are for adults, and age is declared at setup.

Withdrawing consent takes one sentence or one tap, the same effort as giving it.

### Rules that apply

| Area | What applies | What the product does |
| --- | --- | --- |
| Data protection | DPDP Act 2023 and Rules 2025. Duties on notice, consent, security, breach reporting and children's data apply from 13 May 2027 | Itemised notices in the user's language, easy withdrawal, a breach process, adults only, a grievance contact |
| Basis for handling callers' data | The Act recognises data a person volunteers for a stated purpose, and exempts work to prevent and detect offences | Disclosure in the greeting. Scam evidence is handled under its own documented policy |
| Unwanted commercial calls | TRAI's commercial communication rules and its 1600-series mandate for financial firms | Outbound calls are personal, never promotional. Limits and opt-outs are enforced. Service SMS uses registered templates |
| Caller identity | Operators show the registered caller name by default from 1 November 2026 | CallSaathi numbers show the CallSaathi name. The agent never alters caller ID |
| Call forwarding | The telecom department's 2024 suspension of USSD-based forwarding | Operator-approved activation paths only, each proven by a test call |
| Telephony licensing | Voice services run through licensed operators | A licensed Indian provider carries every leg |
| Security incidents | CERT-In's incident reporting directions | An incident runbook, with logs kept to match |
| App store policy | Google Play restricts call-log, SMS and accessibility permissions | The call-screening role replaces call-log access. No accessibility workarounds |

### Security

- Audio and transcripts are encrypted in transit and at rest, with keys held per user.
- No employee hears a call without the user's consent for that call. Every access is logged and reviewed.
- The phone number is the identity, so a SIM or phone change forces re-verification. In Senior mode the family is told.
- Speech and model vendors are bound by contract not to train on call data or keep it.
- Before each phase, a red-team exercise tests whether callers can talk the agent into breaking its rules.

### Safeguards against misuse

- **Covert monitoring.** A family link needs the protected person's spoken consent on their own phone. The link is always visible to them, and personal calls stay private by default.
- **Harassment through retry calling.** Limits, permanent opt-outs and an abuse report line apply, and accounts are suspended on abuse.
- **Impersonation.** The agent always says it is an AI assistant calling for a named user. Custom caller ID is not offered.

## Non-functional requirements

A caller will forgive a machine that is quick and clear, and hang up on one that is slow. Speed and reliability therefore rank with features. The figures below are targets to confirm in the feasibility spike and the beta.

| Area | Requirement |
| --- | --- |
| Voice response | 95% of agent replies start within 1.5 seconds of the caller finishing. The median follows the latency budget |
| Interruption | The agent stops speaking within 300 ms of the caller starting to talk |
| Availability | Inbound answering is available 99.9% of each month |
| Degraded service | If speech or model services fail, callers reach a recorded greeting and voicemail within three seconds, and the user is told |
| Capacity | Plan for one concurrent agent call per 100 active users at peak, and check the ratio in the beta |
| Speech recognition | On phone audio, word error rate of 15% or lower in Hindi, Hinglish and English, and 20% or lower in Tamil and Bengali |
| Understanding | Caller category is correct in 90% or more of the offline test calls for each language |
| Device support | Android 10 and later, phones with 2 GB of memory, an app download under 30 MB |
| Battery and data | Under 2% of battery a day and under 20 MB of mobile data a month, excluding audio playback |
| Poor connectivity | Rules are cached on the phone and alerts fall back to SMS. Call handling does not depend on the phone's data connection |
| Unit cost | The variable cost of an average handled call must fit the price. The target is set when pricing is decided |
| Accessibility | Every spoken output has a text form, and every screen works with TalkBack and large fonts |
| Observability | Each call has a trace of stage timings, model and rule decisions and the outcome, with no raw content in logs |
| Release safety | Changes to prompts, models or rules run against the full test suites, then go to 5% of calls before everyone |
| Recovery | After a regional failure, service returns within one hour with at most 15 minutes of data lost |

## Analytics and instrumentation

Every metric in this spec is computed from 18 events, and none of them carries call content. Phone numbers are hashed before they reach analytics.

| Event | Fired when | Key properties |
| --- | --- | --- |
| `setup_step_completed` | A setup step finishes | Step, voice or tap, seconds taken, operator |
| `forwarding_verified` | The test call passes | Operator, SIM slot |
| `forwarding_lost` | A health check fails | Operator, likely cause |
| `call_arrived` | A call reaches the device or the agent | Mode, known or unknown, route taken |
| `agent_answered` | The agent picks up | Seconds from forward, greeting language |
| `caller_left_early` | The caller hangs up before stating a purpose | Seconds into the call |
| `call_classified` | A category is assigned | Category, confidence, language, turns taken |
| `outcome_decided` | The outcome is fixed | Outcome, deciding rule, duration |
| `put_through_attempted` | The agent rings the user | Reason, result, seconds to join |
| `scam_flagged` | The detector returns a tier | Tier, signal groups, turn number, screening or guard |
| `alert_delivered` | An alert reaches a user or family member | Channel, seconds from call end, acknowledged |
| `message_taken` | A message is stored | Language, has a time, has a callback number |
| `digest_played` | A digest is played or read | Items, seconds to open, follow-up action |
| `nudge_sent` | An immediate nudge goes out | Type, action taken |
| `rule_changed` | A rule is created, edited or removed | Source, rule type |
| `outcome_corrected` | The user disagrees with an outcome | Original and corrected outcome |
| `outbound_attempt` | A retry or booking call is placed | Task type, attempt number, result |
| `consent_changed` | Consent is given or withdrawn | Type, who acted |

### Dashboards

- **Activation.** Install, number verified, permissions granted, forwarding verified, first handled call, active in week 4. Cut by operator and phone maker.
- **Quality.** Right-outcome rate, corrections by category, caller completion, and latency by stage. Cut by language.
- **Safety.** Scam flags by tier and signal, false flags, alert delivery time, opt-outs and abuse reports.

### Quality loop

- Each week, native reviewers label 200 consented calls per language for category, outcome and summary faithfulness.
- Every user correction is reviewed within a week and joins the test set if it shows a gap.
- Wording experiments, such as the greeting, are tested on caller completion. Scam thresholds are never A/B tested on live users.

## Release plan

The plan is a six-week feasibility spike followed by three release phases: Screen, Protect and Act. A phase ends when its gate is met, not when a date arrives. Week numbers are planning estimates counted from kickoff.

```mermaid
flowchart TD
    P0["0 · Foundations<br/>Weeks 1 to 6<br/>forwarding proven on each operator<br/>voice pipeline, 30 staff phones"]
    G1{"Forwarding proven<br/>Jio, Airtel and Vi<br/>one-second replies"}
    P1["1 · Screen<br/>Weeks 7 to 16, closed beta of 500<br/>call screening, messages, priority contacts<br/>summaries, nudges, scam alerts"]
    G2{"Beta quality met<br/>90% right outcomes<br/>scam targets met"}
    P2["2 · Protect<br/>Weeks 17 to 28, public launch<br/>Do Not Disturb, Senior mode<br/>custom messages, Tamil and Bengali"]
    G3{"Launch targets met<br/>privacy review signed<br/>senior tests pass"}
    P3["3 · Act<br/>Weeks 29 to 40<br/>retry calling, appointments, tasks<br/>personal context, iPhone app"]
    P0 --> G1 --> P1 --> G2 --> P2 --> G3 --> P3
    style P2 stroke-width:3px
```

Each diamond is a gate. The next phase starts only when its criteria are met.

| Phase | Who it serves | Features | Languages | Gate to leave the phase |
| --- | --- | --- | --- | --- |
| 0. Foundations, weeks 1 to 6 | The team and 30 staff phones | Forwarding setup, the voice pipeline, a bare screening call | Hindi, Hinglish, English | Every spike item is proven on Jio, Airtel and Vi. Median voice response is one second or less |
| 1. Screen, weeks 7 to 16, closed beta | 500 working professionals in two cities | Call screening, message taking, priority contacts, voice setup, summaries and nudges, scam protection with alerts | Hindi, Hinglish, English | Right-outcome rate of 90% or higher. Scam recall and false-flag targets met. Week-4 retention of 50% or higher |
| 2. Protect, weeks 17 to 28, public launch | Professionals, seniors and their families | Do Not Disturb, Senior mode with strict checks and guarded put-through, custom messages by relationship | Adds Tamil and Bengali | Public-launch targets in the metrics table are met. Privacy and security review is signed off. Usability tests with seniors pass |
| 3. Act, weeks 29 to 40 | All users | Retry calling, two-way appointments and tasks, personal context, an iPhone app in Backup mode | Adds two more languages chosen by demand | Retry reach rate of 70% or higher. Opt-outs and abuse reports under agreed limits. No rise in spam labels on CallSaathi numbers |

Three reasons set this order.

- **Screening first.** Every other feature depends on the forwarding path and on a conversation callers will finish.
- **Seniors second.** A missed scam costs a senior far more, so Senior mode waits until detection has proven itself with a more forgiving audience.
- **Calling out last.** Outbound calls carry the most regulatory and reputational risk, and they work only once people recognise the CallSaathi name.

Four dependencies can move the plan: a contract with a licensed telephony provider, counsel's review of the privacy position, native-speaking conversation designers for each language, and a labelled scam test set.

## Risks and mitigations

The two risks that can end the product are the forwarding path failing and the agent blocking a call that mattered. The table lists these first, then the rest.

| Risk | Why it matters | Mitigation | Early warning |
| --- | --- | --- | --- |
| Forwarding cannot be turned on, or silently stops | Without it the agent never hears a call. Operators and the telecom department control it | Tested activation path per operator, a weekly health check, a guided fallback through phone settings, operator relationships | Setup completion drops for one operator. Forwarding-lost events rise |
| An important call is blocked | One lost hospital or client call destroys trust | Unclear calls become messages, priority is a fixed rule, urgent override, a release-blocking guardrail metric | Wrongly blocked calls above 5 per 1,000 |
| A scam gets through | Harm is severe for seniors. Scams also continue on WhatsApp, beyond the agent's reach | Guarded put-through, strict mode, weekly script refresh, plain statements of what is not covered | Users report a scam on a call the agent connected |
| Android or Play policy changes | The screening role and permissions underpin two of three modes | Documented APIs only, no accessibility workarounds, Backup mode works without the role | Notes from Play review. Changes in Android previews |
| Callers hang up on a machine | No purpose stated means no message and no decision | Replies inside a second, a five-second greeting, native scripts, voicemail fallback | Caller completion under 60% |
| Speech quality in noisy, code-mixed calls | Misheard names and times make messages useless | Vendor comparison per language on phone audio, launch bars, read-backs | Rising corrections to messages |
| Cost per call exceeds what users pay | Indian consumers are price-sensitive, and speech services bill by the minute | Call-length cap, fast declines, cheaper models for classification, pricing research before public launch | Cost per active user against price |
| Outbound calls are labelled spam or draw complaints | Labels cut pickup for every user and invite regulator attention | Limits, opt-outs, quiet hours, the CallSaathi name on screen, a heads-up text | Spam labels on CallSaathi numbers. Falling answer rates |
| Rules change on data, AI disclosure or forwarding | A new rule could remove a core step | Disclosure by default, data in India, a design that can run without recordings, counsel engaged early | Consultations from TRAI, the telecom department or the IT ministry |
| Misuse for covert monitoring or harassment | Harm to people, and to the brand | Spoken consent on the person's own phone, visible links, limits, an abuse line, suspension | Abuse reports. One account calling many people |
| Callers talk the agent out of its rules | A manipulated agent could connect a scammer or leak details | The rules engine has the final say, a separate scam classifier, red-team tests before each phase | Red-team pass rate falls |
| A summary states something the caller did not say | The user acts on wrong information | Names, times and numbers come only from the transcript, audio is always attached, weekly audit | Audit findings. Users correcting messages |
| Funded competitors and built-in features | Screening alone is no longer a difference | Focus on seniors and families, calling out, and voice-only use. Partnerships with banks and senior-care providers | Beta users switching. Competitor launches for seniors |
| A breach of recordings | Callers' voices and private messages are exposed | Short retention, keys per user, minimal access, a breach runbook | Unusual access patterns |
| A speech or model vendor fails or raises prices | The agent stops, or margins vanish | One interface over vendors, a second vendor per language, recorded fallback | Vendor error rates and price notices |

## Assumptions and open questions

This spec makes nine assumptions beyond the brief and leaves fifteen questions open. The assumptions need a yes or no from the product owner before design starts.

### Assumptions

1. **Android first.** Only Android lets an app reject a call before it rings, which Screen unknown and Do Not Disturb rely on. An iPhone app follows in phase 3 with Backup mode.
2. **The greeting says "AI assistant" and "recorded line".** The brief's line said only "assistant". The change supports honesty and consent.
3. **Each user gets a dedicated CallSaathi number.**
4. **Indian English joins Hindi and Hinglish in the beta.** Tamil and Bengali arrive at public launch.
5. **Inbound features ship before outbound ones,** and Senior mode ships at public launch, not in the beta.
6. **Guarded put-through is added to the brief** (SCM-11).
7. **Screen unknown is added as a third mode** between Backup and Do Not Disturb.
8. **Every target is a proposal** until the beta provides baselines.
9. **Users are adults.**

### Open questions: product

- [ ] What is the price, what is free, and who pays for a parent's account? Truecaller's assistant plan started at ₹149 a month in 2023.
- [ ] Should family alerts be on by default for users outside Senior mode?
- [ ] Should the agent ever call back a missed caller who left no message?
- [ ] Which two languages follow Tamil and Bengali?
- [ ] Does opening with "AI assistant" lower caller completion, and by how much? Test in the beta.
- [ ] Can seniors on feature phones be served through forwarding and the call-in line alone?
- [ ] Is there any acceptable way to help with scams that start or continue on WhatsApp?

### Open questions: telephony and cost

- [ ] What does an average handled call cost across telephony, speech and model services?
- [ ] What does a dedicated number per user cost, and are enough numbers available?
- [ ] How are forwarded minutes billed on common prepaid plans, by operator?
- [ ] Should a dual-SIM user protect both numbers under one account?
- [ ] Can a report be filed on Sanchar Saathi through an interface, or only by hand-off?

### Open questions: legal

- [ ] Does the one-year minimum for logs cover call audio and transcripts?
- [ ] Is the spoken disclosure a sufficient basis for recording callers, and may scam patterns be shared across users?
- [ ] May a put-through ever reach the user through the app over data?

## Appendix

Four sample dialogues, draft greetings in three languages, and a glossary. The dialogues show the target behaviour and are not final scripts.

### A friend leaves a message, in Hinglish

- **Agent:** Hello, I'm Rohan's AI assistant on a recorded line. May I know what this is about?
- **Caller:** Haan, main Rahul bol raha hoon. Rohan se kehna aaj shaam 7 baje milte hain.
- **Agent:** Ji Rahul, main Rohan ko bata dunga ki aap aaj shaam 7 baje milna chahte hain. Kya isi number par call back karein?
- **Caller:** Haan, isi par.
- **Agent:** Theek hai. Rohan 5 baje ke baad free honge. Dhanyavaad.

### A sales call is declined

- **Caller:** I'm calling about a pre-approved personal loan for Mr Rohan.
- **Agent:** Thank you, he isn't interested in loans. Please take this number off your list. Goodbye.

### A scam call is ended

- **Caller:** This is the police. A parcel in this number's name contains drugs. Connect me now or a warrant will be issued.
- **Agent:** May I have your name and your station's landline number?
- **Caller:** There is no time. Transfer 50,000 rupees to the verification account immediately.
- **Agent:** This call is being ended. Goodbye.
- **Alert to the user:** "A caller claimed to be the police and demanded money. It is likely a scam. The call was ended and the number is blocked."

### The agent books an appointment

- **Agent:** Hello, I'm an AI assistant calling for Rohan on a recorded line. He would like a haircut on Saturday after 4 pm.
- **Salon:** On Saturday we have 4:30 or 6.
- **Agent:** 4:30 please, in the name of Rohan.
- **Salon:** Done. Ask him to come ten minutes early.
- **Agent:** Thank you. Saturday at 4:30 pm for Rohan. Goodbye.

### Draft greetings for native review

| Language | Draft greeting |
| --- | --- |
| Hindi | "Namaste, main Rohan ji ka AI assistant bol raha hoon. Yeh call record ho rahi hai. Bataiye, kis baare mein baat karni thi?" |
| Tamil | "Vanakkam, naan Rohan-oda AI assistant pesaren. Indha call record aagudhu. Enna vishayama call panreenga?" |
| Bengali | "Nomoshkar, ami Rohan-er AI assistant bolchhi. Ei call-ti record hochchhe. Ki byapare phone korechhen?" |

### Glossary

| Term | Meaning |
| --- | --- |
| Agent, Saathi | The AI assistant that answers and places calls for one user |
| Backup, Screen unknown, Do Not Disturb | The three modes that decide which calls ring the phone |
| Put-through | The agent rings the user and joins them to the caller |
| Guarded put-through | A put-through where the agent stays on the line to listen for scam signals |
| Priority contact | A person whose calls always ring the phone |
| Family member | A person the senior has allowed to receive alerts and summaries |
| Digest, nudge | The periodic spoken summary, and an immediate alert |
| Conditional call forwarding | An operator service that sends a call elsewhere when the phone is busy, unanswered or unreachable |
| Call-screening role | An Android role that lets one app decide whether an incoming call rings |
| CNAP | Calling Name Presentation. The operator shows the caller's registered name |
| 1600 series | Numbers reserved for service and transactional calls from banks and other regulated financial firms |
| Digital arrest | A fraud in which callers pose as police or officials and hold a victim on a call under threat of arrest |
| DPDP | India's Digital Personal Data Protection Act 2023 and its 2025 Rules |
| TRAI, DoT | The telecom regulator, and the Department of Telecommunications |
| Sanchar Saathi | The telecom department's citizen portal, which takes reports of suspected fraud calls |
| 1930 | The national cybercrime helpline |

## Sources

Pages opened for the figures and rules cited above, as of 28 November 2026.

- [LocalCircles survey on unwanted calls, PTI in Business Standard, 1 Sep 2024](https://www.business-standard.com/industry/news/95-mobile-users-get-daily-pesky-calls-mainly-from-finance-realty-survey-124090100402_1.html)
- [Home ministry data on digital arrest and cyber fraud, ThePrint, 18 Feb 2026](https://theprint.in/india/governance/after-465-spike-in-2024-mha-data-shows-digital-arrest-scams-are-on-a-decline-in-india/2857002/)
- [Truecaller Assistant launch in India, GSMArena, 19 Jul 2023](https://www.gsmarena.com/truecaller_assistant_india_launch_price_details-news-59245.php)
- [Assistant activation in India, Truecaller support](https://truecallercare.freshdesk.com/support/solutions/articles/81000413010-assistant-activation-in-india)
- [Equal AI funding round and user numbers, Entrepreneur India, 12 Jun 2026](https://india.entrepreneur.com/business-news/prosus-ventures-tomales-bay-capital-lead-usd-30-mn-round-in-equal-ai)
- [Temporary suspension of USSD-based call forwarding, Department of Telecommunications, 28 Mar 2024](https://dot.gov.in/sites/default/files/28032024%20ussd.pdf)
- [Mandatory adoption of the 1600 series, TRAI press release 135/2025, 19 Nov 2025](https://trai.gov.in/sites/default/files/2025-11/PR_No.135of2025.pdf)
- [Caller name display from 1 November 2026, Inc42, 15 Oct 2026](https://inc42.com/buzz/centre-directs-telcos-to-display-caller-names-from-november-1/)
- [DPDP Act and Rules: phased implementation, Hogan Lovells, 17 Nov 2025](https://www.hlc.com/en/publications/indias-digital-personal-data-protection-act-2023-brought-into-force-)
- [Screen calls, Android Developers](https://developer.android.com/develop/connectivity/telecom/dialer-app/screen-calls)
