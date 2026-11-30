/**
 * User-facing copy. Strings are verbatim from specs/DESIGN_SPEC.md and are
 * load-bearing: do not rewrite, shorten or add exclamation marks.
 * English only for now; the other launch languages are written natively
 * later (LNG-6), not translated from these.
 */
export const strings = {
  tabs: {home: 'Home', calls: 'Calls', rules: 'Rules', you: 'You'},
  stateLine: {
    answering: 'Answering your calls',
    notAnswering: 'Not answering — tap to fix',
    quiet: (time: string, who: string) => `Quiet until ${time} · ${who}`,
    paymentNeeded: 'Not answering — payment needed',
    trouble: 'Saathi is having trouble',
    checking: 'Checking…',
  },
  strips: {
    offline: 'No connection — I’ll text you anything urgent',
    outage: 'Your calls are going to voicemail. I’ll tell you when I’m back.',
  },
  home: {
    // Not in the specs: said when the server runs with no configuration.
    demoTitle: 'Demo data',
    demoBody:
      'These calls, people and reminders are invented so you can look around. Everything you change is saved. Add a .env file and start again to run the real app.',
    // Not in the specs: said when the server runs without its AI keys.
    keysNotSet: (keys: string) => `Key not set: ${keys}`,
    keysNotSetBody:
      'Speaking to Saathi, spoken summaries and answering live calls are off until the server has it. Everything else works.',
    emptyLine1: 'Nothing yet today.',
    emptyLine2: 'I’ll tell you when someone calls.',
    tryDemo: 'Try the demo call',
    holdToTalk: 'Hold to talk',
    micDisabled: 'Microphone permission needed — tap to grant',
    earlierToday: 'Earlier today',
    lastUpdated: (time: string) => `last updated ${time}`,
    play: 'Play',
    starting: 'Getting it ready…',
    loadError: 'I couldn’t load this.',
    retry: 'Try again',
  },
  repair: {
    simTitle: 'Your new SIM turned off call forwarding.',
    simBody: (time: string) =>
      `Strangers are reaching you directly since ${time}.`,
    simAction: 'Turn it back on',
    planTitle: (date: string) => `Your plan ended on ${date}`,
    planBody: 'You can still talk to me and read old messages.',
    planAction: 'Renew',
  },
  calls: {
    title: 'Calls',
    search: 'Search calls',
    emptyFirst: 'No calls handled yet.',
    emptyToday: 'Nothing today.',
    noMatches: 'No calls match that.',
    unknownNumber: 'Unknown number',
    salesDeclined: (n: number) => `${n} sales calls declined`,
    outcome: {
      put_through: 'Put through',
      message: 'Message taken',
      callback: 'Callback offered',
      declined: 'Declined',
      scam: 'Ended as a scam',
      suspicious: 'Suspicious — not connected',
      impersonation: 'Claimed to be family — not connected',
      institution: 'Asked them to call through their published number',
    },
    category: {sales: 'sales'},
    flag: {
      degraded: 'Handled by voicemail — the service was down',
      unreachable: 'You were unreachable',
      audio_not_kept: 'Audio not kept — the caller objected',
      guarded: 'I stayed on the line and cut in',
      language_unsupported: 'Language not supported — recorded for you',
    },
    action: {
      call_back: 'Call back',
      put_through_next: 'Put through next time',
      block: 'Block',
      report: 'Report',
      genuine: 'This was real',
    },
    play: 'Play',
    pause: 'Pause',
    noAudio: 'No recording',
  },
  detail: {
    back: 'Back',
    more: 'More',
    theMessage: 'The message',
    whoCalled: 'Who called',
    message: 'Message',
    when: 'When',
    callBackOn: 'Call back on',
    sameNumber: 'Same number',
    seeTranscript: 'See transcript',
    saathi: 'Saathi',
    misheard: 'I may have misheard this',
    reply: 'Reply',
    remindMe: 'Remind me',
    deleteCall: 'Delete this call',
    thisWasWrong: 'This was wrong',
    deleted: 'Call deleted',
    summaryTab: (language: string) => `Summary (${language})`,
    originalTab: (language: string) => `Original (${language})`,
    keptOriginal: 'I’ve kept their own words and voice.',
    unsupported: 'I don’t speak this language yet, so I recorded it for you.',
    theyClaimed: 'They claimed',
    theyAskedFor: 'They asked for',
    blockedUntil: (date: string) => `This number is blocked until ${date}`,
    unblock: 'Unblock',
    unblocked: 'This number is no longer blocked',
    reportSanchar: 'Report on Sanchar Saathi',
    ringSaved: 'Ring their saved number',
    loadError: 'I couldn’t load this call.',
  },
  correction: {
    title: 'What should I have done?',
    current: 'What I did',
    save: 'Save this rule',
    footnote: 'You can change or delete this later in Rules.',
    option: {
      put_through: 'Put them through',
      message: 'Take a message',
      callback: 'Offer a callback time',
      declined: 'Decline them',
      scam: 'It was a scam',
    },
    consequence: {
      put_through: 'They’ll ring your phone from now on',
      message: undefined,
      callback: undefined,
      declined: 'I’ll decline this number from now on',
      scam: 'I’ll end calls from this number',
    },
  },
  // The specs describe these two sheets but give no wording for them.
  genuine: {
    title: 'This was real',
    body: 'I’ll allow this number from now on. The call will be reviewed so I learn from it.',
    confirm: 'Allow this number',
  },
  report: {
    title: 'Report on Sanchar Saathi',
    body: 'These details go with your report. You can also call the cybercrime helpline on 1930.',
    number: 'Number',
    time: 'Time',
    summary: 'What happened',
    confirm: 'Continue to Sanchar Saathi',
  },
  rules: {
    title: 'Rules',
    section: {
      hours: 'Your hours',
      who: 'Who gets through',
      decline: 'What I decline',
      say: 'What I say to people',
      book: 'Who can book you',
    },
    source: {
      saidOn: (date: string) => `said on ${date}`,
      saidAt: (time: string) => `said at ${time}`,
      calendar: 'from your calendar',
      noticed: 'noticed, you agreed',
      call: 'changed from a call',
      // Not in the specs: a rule made by a tap on a call card.
      correction: 'from a call you corrected',
    },
    expiresMidnight: 'Expires at midnight',
    expiresOn: (date: string) => `Expires ${date}`,
    closesOn: (date: string, days: number) =>
      days <= 0
        ? `Closes ${date} · today`
        : `Closes ${date} · ${days} ${days === 1 ? 'day' : 'days'} left`,
    paused: 'Paused',
    overridden: (who: string) => `A more specific rule applies to ${who}`,
    needsPermission: (what: string) => `Paused — needs ${what} permission`,
    grant: 'Grant',
    expired: (n: number) => `Expired (${n})`,
    emptyLine: 'You haven’t told me anything yet.',
    emptyExample:
      '“I’m at work 9 to 5. Always put Amma through. No loan calls.”',
    tellMe: 'Tell me',
    // Not in the specs: the delete confirmation.
    deleteTitle: 'Delete this rule?',
    deleteConfirm: 'Delete',
    deleted: 'Rule deleted',
    switchLabel: (sentence: string) => `${sentence}, on or off`,
  },
  you: {
    title: 'You',
    people: 'People',
    knows: 'What Saathi knows',
    tasks: 'Tasks',
    reminders: 'Reminders',
    family: 'Family',
    languages: 'Languages and voice',
    rhythm: 'When I tell you things',
    forwarding: 'Forwarding',
    privacy: 'Privacy and recordings',
    plan: 'Your plan',
    help: 'Help',
    about: 'About',
    forwardingBroken: (time: string) => `Not working since ${time}`,
    planEnded: (date: string) => `Ended on ${date}`,
  },
  people: {
    title: 'People',
    always: (n: number) =>
      `Always get through · ${n} ${n === 1 ? 'person' : 'people'}`,
    everyMode: 'Rings in every mode',
    numbers: (n: number) => `${n} numbers`,
    groups: 'Groups',
    group: {
      family: 'Family',
      friends: 'Friends',
      work: 'Work',
      clients: 'Clients',
      services: 'Services',
      everyone_else: 'Everyone else',
    },
    blocked: (n: number) => `Blocked · ${n} ${n === 1 ? 'number' : 'numbers'}`,
    optedOut: 'Asked not to be called by Saathi',
    scope: {
      priority: 'Saathi can see: your important people only',
      groups: 'Saathi can see: the groups you chose',
      all: 'Saathi can see: all your contacts',
      none: 'Contacts not shared — everyone is treated as unknown',
    },
    change: 'change',
    add: 'Add someone',
    addTitle: 'Who should always get through?',
    addBody:
      'Their calls ring in every mode, even Do Not Disturb. Choose the people you would want in an emergency.',
    addSearch: 'Search your contacts',
    addNone: 'No one else is saved yet. Import your contacts first.',
    addNoMatch: 'No one by that name.',
    addMore: (n: number) => `${n} more. Type a name to find them.`,
    added: (name: string) => `${name} will always get through`,
    importTitle: 'Import contacts from this phone',
    importBody:
      'So calls show the caller’s name. Only names and numbers are sent.',
    importing: 'Importing…',
    imported: (added: number, updated: number) =>
      added === 0 && updated === 0
        ? 'Your contacts are already up to date.'
        : [
            added > 0
              ? `${added} ${added === 1 ? 'contact' : 'contacts'} added`
              : '',
            updated > 0 ? `${updated} updated` : '',
          ]
            .filter(Boolean)
            .join(', ') + '.',
    importNone: 'No contacts with a phone number were found.',
    importDenied:
      'Contacts are not allowed. Turn them on for this app in the phone’s Settings.',
    importFailed: 'I couldn’t import your contacts. Try again.',
    empty: 'Add the people who should always get through.',
    menu: {
      addToGroup: 'Add to a group',
      remove: 'Remove from important',
      block: 'Block this number',
    },
    // Not in the specs: confirmations after a menu action.
    removed: (name: string) => `${name} is no longer on your important list`,
    grouped: (name: string, group: string) => `${name} is in ${group}`,
    blockedDone: (name: string) => `I’ll decline calls from ${name}`,
  },
  blocked: {
    title: 'Blocked',
    scamOn: (date: string) => `Ended as a scam on ${date}`,
    userOn: (date: string) => `You blocked this on ${date}`,
    until: (date: string) => `Blocked until ${date}`,
    unblock: 'Unblock',
    empty: 'No blocked numbers.',
    unblocked: (number: string) => `${number} is no longer blocked`,
  },
  knows: {
    title: 'What Saathi knows',
    subtitle: 'Everything I’ve learnt. Delete anything.',
    section: {
      hours: 'Your hours',
      routines: 'Your routines',
      interests: 'What you’re looking for',
      expected: 'Calls you’re expecting',
    },
    source: {
      said: 'you said',
      calendar: 'from your calendar',
      noticed: 'noticed, you agreed',
      call: 'changed from a call',
      correction: 'from a call you corrected',
    },
    waiting: (since: string) => `Waiting since ${since}`,
    conflict: 'Your calendar says otherwise',
    delete: 'Delete',
    ask: 'Ask me what I know',
    // Not in the specs.
    empty: 'I don’t know anything about you yet.',
    deleted: 'Deleted',
  },
  suggestion: {
    noticed: 'I noticed',
    yes: 'Yes, do that',
    no: 'No',
    fromCall: (name: string) => `From ${name}’s call`,
    save: 'Save',
    change: 'Change',
    // Not in the specs.
    saved: 'Reminder saved',
  },
  voice: {
    tapToStop: 'Tap to stop',
    stop: 'Stop',
    yes: 'Yes, do it',
    no: 'No, change it',
    iHeard: 'I heard',
    error: 'I didn’t catch that.',
    // Not in the specs: the overlay needs a way out on phones with no back key.
    close: 'Close',
    tryAgain: 'Say it again',
    // Not in the specs: the overlay's way to type the same sentence.
    typeInstead: 'Type instead',
    typeHere: 'Type what you’d say',
  },
  quiet: {
    title: 'How long should I keep it quiet?',
    oneHour: '1 hour',
    twoHours: '2 hours',
    until: (time: string) => `Until ${time}`,
    choose: 'Choose',
    hours: (n: number) => `${n} hours`,
    whoCanReach: 'Who can still reach you',
    anyoneUrgent: 'anyone who says it’s urgent',
    start: 'Start',
    reach: (first: string, others: number) =>
      others > 0
        ? `${first} and ${others} ${others === 1 ? 'other' : 'others'} can reach you`
        : `${first} can reach you`,
    reachUrgentOnly: 'Anyone who says it’s urgent can reach you',
    endNow: 'End now',
    // The button's spoken label; on screen it is an icon at the top right of Home.
    button: 'Do not disturb',
    whileQuiet: 'While you were quiet',
    held: 'Held during your meeting',
    onDemand: 'On demand',
  },
  family: {
    protected: 'Protected',
    notAnsweringSince: (day: string) => `Not answering since ${day}`,
    screened: (n: number) =>
      `${n} ${n === 1 ? 'call' : 'calls'} screened this week`,
    scams: (n: number, day: string) =>
      `${n} ${n === 1 ? 'scam' : 'scams'} stopped on ${day}`,
    call: (name: string) => `Call ${name}`,
    whatICanSee: 'See what I can see',
    // DESIGN_SPEC says "Help her fix it"; the name avoids assuming a pronoun.
    helpFix: (name: string) => `Help ${name} fix it`,
  },
  putThrough: {
    brand: 'CallSaathi',
    answer: 'Answer',
    message: 'Message',
    holding: 'is holding for you',
  },
  onb: {
    promise: {
      title: 'Saathi answers your phone\nwhen you can’t.',
      body: 'It asks who’s calling and why, puts through what matters, and stops scam calls.',
      start: 'Get started',
      price: 'Free for 30 days, then ₹299 a month',
    },
    number: {
      title: 'What’s your number?',
      body: 'I’ll answer calls to this number when you can’t.',
      send: 'Send code',
      label: 'Mobile number',
    },
    code: {
      title: 'Enter the code',
      sentTo: (number: string) => `Sent to ${number} · `,
      change: 'change',
      resendIn: (time: string) => `Resend in ${time}`,
      resend: 'Resend code',
      wrong: 'That code didn’t work. Try again.',
      expired: 'This code has expired.',
      label: 'Six-digit code',
    },
    language: {
      title: 'Which language should I speak?',
      body: 'You can change this later.',
      hear: (name: string) => `Hear ${name}`,
      next: 'Continue',
    },
    consent: {
      title: 'What I’ll collect, and why',
      body: 'In your language, in plain words. You choose the last four.',
      rows: [
        [
          'Your number and language',
          'to run the service',
          'kept while you have an account',
        ],
        [
          'Call recordings',
          'so you can hear messages',
          'kept 30 days, you can change this',
        ],
        ['Transcripts and summaries', 'for your digests', 'kept 90 days'],
        ['Who called and when', 'so I can apply your rules', 'kept 90 days'],
        ['Scam evidence', 'to report fraud', 'kept 180 days'],
      ] as const,
      choices: 'Your choices',
      choice: {
        contacts: ['Share my contacts', 'so I know who’s calling'],
        calendar: ['Read my calendar free times', 'for bookings'],
        family: ['Let family see scam alerts', 'for Senior mode'],
        improve: ['Use my calls to improve CallSaathi', ''],
      },
      promise: 'No one at CallSaathi hears your calls without your say.',
      adult: 'I’m 18 or older',
      agree: 'Agree and continue',
    },
    perm: {
      step: (n: number) => `Step ${n} of 4`,
      allow: 'Allow',
      notNow: 'Not now',
      ask: {
        microphone: [
          'Let me hear you',
          'This is how you talk to me. Without it, you’ll have to type.',
        ],
        screening: [
          'Let Saathi answer calls',
          'This lets me pick up the calls you don’t want to take. Without it, I can still answer the ones you miss.',
        ],
        contacts: [
          'Let me see who’s calling',
          'I use this to know your family from a stranger.',
        ],
        notifications: [
          'Let me reach you',
          'This is how I tell you about a call. Without it, I can only text you.',
        ],
      },
      // The three scope names are from P-05; the line under each is not in the specs.
      scope: {
        priority: [
          'Only my important people',
          'Everyone else is treated as unknown',
        ],
        groups: ['Selected groups', 'I’ll know the groups you pick'],
        all: ['All my contacts', 'I’ll know everyone you’ve saved'],
      },
      recommended: 'recommended',
      without: 'Without this…',
      // Only the call-screening list is given in P-06; the others follow UX_SPEC stage 3.
      lost: {
        microphone: [
          'You’ll have to type to me',
          'I can still answer your calls',
        ],
        screening: [
          'Screen unknown mode won’t work',
          'Do Not Disturb won’t work',
          'I can still answer calls you miss',
        ],
        contacts: [
          'Every caller is treated as unknown',
          'I can still answer calls you miss',
        ],
        notifications: ['Digests are silent', 'I can only text you'],
      },
      continueAnyway: 'Continue anyway',
      letMeAllow: 'Let me allow it',
    },
    sim: {
      title: 'Which number should I protect?',
      body: 'I can only silence calls on a number whose forwarding I’ve tested.',
      row: (slot: number, operator: string, last4: string) =>
        `SIM ${slot} · ${operator} · •••• ${last4}`,
      notProtected: 'not protected',
      next: 'Continue',
    },
    fwd: {
      title: 'Turning on call forwarding',
      on: (operator: string) => `On ${operator} · `,
      change: 'change',
      wifi: 'Switch off Wi-Fi calling first.',
      // DESIGN_SPEC says "Show me how"; this opens the phone's settings instead.
      openSettings: 'Open phone settings ›',
      settingsFailed: 'I couldn’t open settings. Go there yourself:',
      // Not in the specs: iOS cannot open the switch itself, so the way is spelt out.
      iosTitle: 'Switching off Wi-Fi calling',
      iosOpen: 'Open Settings',
      condition: {
        busy: 'When you’re busy',
        no_answer: 'When you don’t answer',
        unreachable: 'When you’re unreachable',
      },
      done: 'done',
      failed: 'failed',
      running: '…',
      refused: (operator: string) => `${operator} didn’t accept the code.`,
      tryAgain: 'Try again',
      byHand: 'Set it by hand ›',
      turnOn: 'Turn it on',
      test: 'Test it',
      // Not in the specs: the operator picker and the by-hand screen's wording.
      pickOperator: 'Which operator are you on?',
      manualTitle: 'Set it by hand',
      manualBody: 'Dial this from your phone’s own dialler, then come back.',
      copy: 'Copy',
      copied: 'Copied',
      manualDone: 'I’ve done it',
      // Not in the specs: forwarding set by hand, one condition at a time,
      // for phones that cannot dial the codes themselves (every iPhone).
      guided: {
        step: (n: number) => `Step ${n} of 3`,
        body: 'Dial this code from your phone’s own dialler. You’ll see a short confirmation.',
        iosHow:
          'Open the Phone app and go to Keypad. Type this code exactly as shown, or paste it: press and hold the empty space above the keypad and choose Paste. Then press the green call button.',
        copied: 'Copied',
        androidHow: 'The dialler opens with the code typed in. Press call.',
        openDialler: 'Open the dialler',
        copyCode: 'Copy the code',
        diallerFailed:
          'I couldn’t open the dialler. Copy the code and dial it yourself.',
        next: 'I’ve done it — next',
        last: 'I’ve done it',
        noLuck:
          'No confirmation? Check Wi-Fi calling is off and try again. Some operators set this in their own app.',
        again: 'Do this one again',
      },
    },
    test: {
      calling: 'Calling you now',
      callingBody: 'Your phone will ring. Decline it, and I’ll answer.',
      working: 'Forwarding is working',
      workingBody: 'Strangers now reach me first when you can’t pick up.',
      teach: 'Teach me your rules',
      failed: 'That didn’t reach me',
      noForward:
        'Your phone rang, but the call didn’t forward when you declined it.',
      // Not in the specs.
      timeout: 'I called, but your phone didn’t ring.',
      // Not in the specs: the test when the user places the call themselves.
      guidedTitle: 'Now call your own number',
      guidedBody:
        'Use another phone. When yours rings, decline it. I’ll know as soon as the call reaches me.',
      guidedWaiting: 'Waiting for the call…',
      guidedTimeout: 'I waited two minutes and no call reached me.',
      tryAgain: 'Try again',
      byHand: 'Set it by hand',
    },
    teach: {
      question: 'When are you usually busy, and who should always get through?',
      typeInstead: 'Type instead',
      // Not in the specs: the typed fallback's field and button.
      typePlaceholder: 'I’m at work 9 to 5…',
      send: 'Send',
    },
    name: {
      // Not in the specs: no screen asks for the name the greeting uses.
      askTitle: 'What should callers call you?',
      askBody: 'They’ll hear “your name’s AI assistant”.',
      placeholder: 'Your first name',
      next: 'Continue',
      title: 'Did I say your name right?',
      body: 'Callers will hear this.',
      right: 'Sounds right',
      again: 'Try again',
      spell: 'Spell it for me',
      spellPlaceholder: 'Type it the way it sounds',
    },
    demo: {
      title: 'Hear what your callers will hear',
      good: 'Sounds good',
      changeVoice: 'Change my voice',
    },
    done: {
      title: 'You’re set up',
      body: 'I’m answering your calls. I’ll tell you when someone rings.',
      home: 'Go to Home',
    },
    // Not in the specs: passes by a step that waits on something.
    skip: 'Skip',
    resume: (where: string) => `You stopped at ${where}. Carry on?`,
    // Only "call forwarding" is given in P-13.
    stepName: {
      promise: 'the start',
      verify: 'your number',
      language: 'your language',
      consent: 'what I collect',
      perm_microphone: 'permissions',
      perm_screening: 'permissions',
      perm_contacts: 'permissions',
      perm_notifications: 'permissions',
      sim: 'choosing a SIM',
      forwarding: 'call forwarding',
      test: 'the test call',
      teach: 'your rules',
      name: 'your name',
      demo: 'the demo call',
      done: 'the end',
    },
  },
  // Where DESIGN_SPEC writes "her" or "him" about someone being called, these
  // use the person's name or "they", so the app never assumes a pronoun.
  tasks: {
    title: 'Tasks',
    status: {
      trying: 'Trying',
      calling: 'Calling now',
      paused: 'Paused',
      reached: 'Reached',
      stopped: 'Stopped',
    },
    tries: (n: number) => `${n} ${n === 1 ? 'try' : 'tries'}`,
    nextAt: (time: string) => `next at ${time}`,
    pausedUntil: (time: string) => `Paused until ${time}`,
    note: {
      wrong_person: 'Someone else answered — I didn’t pass the message on.',
      voicemail: 'Went to voicemail — I left nothing.',
      menu: 'Working through their menu',
    },
    stopped: {
      limit: (n: number) => `Stopped after ${n} tries`,
      // Not in the specs: the wording for two of the four stop reasons.
      they_called: 'They called you directly',
      cancelled: 'You stopped this',
    },
    stop: 'Stop',
    tryTomorrow: 'Try again tomorrow',
    atLimit: (n: number) =>
      `You have ${n} tasks running. Stop one to start another.`,
    // Not in the specs.
    empty: 'Nothing running.',
    stoppedToast: (who: string) => `I’ve stopped trying ${who}`,
    retryToast: (who: string) => `I’ll try ${who} again tomorrow`,
    bookings: 'Bookings',
  },
  taskConfirm: {
    title: 'I’ll do this',
    who: 'Who',
    what: 'What',
    how: 'How',
    until: 'Until',
    tries: 'Tries',
    message: 'I’ll pass on the message',
    connect: 'I’ll connect you when they answer',
    upTo: (n: number) => `Up to ${n}, starting now`,
    textFirst: (name: string) =>
      `Want to text ${name} first so they know the number?`,
    sendText: (name: string) => `Send ${name} a text`,
    textBody: 'My assistant will call you from this number.',
    start: 'Start',
    change: 'Change it',
  },
  booking: {
    waiting: 'Waiting for your yes',
    when: (day: string, minutes: number) => `${day} · ${minutes} minutes`,
    who: 'Who',
    why: 'Why',
    where: 'Where',
    approve: 'Approve',
    decline: 'Decline',
    eitherWay: 'I’ll tell them either way.',
    approved: 'In your calendar · they’ve been texted',
    moved: 'They moved this',
    expired: 'This expired — they were told you couldn’t make it',
    // Not in the specs.
    declined: 'Declined · they’ve been told',
    beforeCall: 'Before I call',
    nothingElse: 'I’ll give them your name and this number. Nothing else.',
    callThem: 'Call them',
    nothingMatched: 'Nothing matched what you asked for',
    offered: (who: string) => `${who} offered these instead:`,
    bookPicked: 'Book the one I picked',
    leave: 'Leave it',
    notBooked: 'I didn’t book anything.',
  },
  reminders: {
    title: 'Reminders',
    from: (name: string) => `from ${name}’s call`,
    wasDue: (time: string) => `Was due at ${time}`,
    empty: 'No reminders.',
    later: 'Later',
    done: 'Done',
    changeTime: 'Change the time',
    // Not in the specs.
    doneToast: 'Reminder done',
    laterToast: 'I’ll remind you in an hour',
  },
  // Family copy uses the parent's name or "they" where DESIGN_SPEC writes
  // "her" or "she", so the app never assumes a pronoun.
  fam: {
    title: 'Family',
    emptyTitle: 'Protect a parent',
    emptyBody:
      'Saathi answers strangers before their phone rings, stops scam calls, and tells you straight away.',
    willSee: ['Scam alerts, straight away', 'A daily count of calls screened'],
    wontSee: ['Who called them', 'What anyone said'],
    setUp: 'Set this up for a parent',
    permissionNote: 'They’ll be asked for their permission in their own voice.',
    // Not in the specs: the two fields that say who to invite.
    inviteTitle: 'Who should I protect?',
    inviteName: 'What you call them',
    inviteNumber: 'Their mobile number',
    inviteSend: 'Text them a link',
    texted: (name: string) => `I’ve texted ${name} a link`,
    textedBody: (language: string) =>
      `When they open it, I’ll speak to them in ${language} and ask their permission. You’ll see their progress here.`,
    resend: 'Send the link again',
    resent: 'I’ve sent the link again',
    settingUp: (name: string) => `${name} is setting up`,
    step: {
      language: (detail?: string) =>
        detail ? `Chose a language — ${detail}` : 'Choosing a language',
      consent: () => 'Gave permission',
      forwarding: () => 'Turning on call forwarding',
      test: () => 'Test call',
    },
    stuckNote: (operator: string) =>
      `On ${operator}. This is the step people get stuck on.`,
    stalled: (minutes: number) => `No progress for ${minutes} minutes.`,
    callAndHelp: (name: string) => `Call ${name} and help`,
    thisWeek: 'This week',
    screened: (n: number) => `${n} ${n === 1 ? 'call' : 'calls'} screened`,
    scamStopped: '1 scam stopped — ',
    suspicious: (n: number) =>
      `${n} suspicious ${n === 1 ? 'call' : 'calls'} not connected`,
    canSeeTitle: 'What I can see',
    canSee: ['Scam alerts, straight away', 'Daily counts of calls screened'],
    cannotSee: (name: string) => [
      `Who called ${name}`,
      'What anyone said',
      `${name}’s recordings or transcripts`,
      `Where ${name} is`,
    ],
    allowed: (name: string, date: string) =>
      `${name} allowed this on ${date}. They can end it at any time, and I’ll remind them every 90 days.`,
    linked: (n: number, max: number) => `Linked family · ${n} of ${max}`,
    addedBy: (who: string, date: string) => `added by ${who} · ${date}`,
    contacts: (name: string) => `${name}’s important contacts`,
    daily: {
      screened: 'Calls screened',
      putThrough: (name: string) => `Put through to ${name}`,
      messages: 'Messages taken',
      sales: 'Sales calls declined',
      suspicious: 'Suspicious, not connected',
    },
    alert: {
      title: 'Scam call stopped',
      safe: (name: string) =>
        `${name} was not connected and has been told there is nothing to do.`,
      hear: 'Hear it',
      whatSaid: 'What they said',
      // Not in the specs: US-FAM-4 asks for a line on what is not included.
      onlyThis: (name: string) => `This is all I share about ${name}’s calls.`,
      close: 'Close',
    },
    remote: {
      banner: (name: string) =>
        `${name} will be told about any change you make here.`,
      told: (name: string, sentence: string) =>
        `I’ve told ${name}: “${sentence}”`,
    },
    ended: (name: string, date: string) => `${name} ended this on ${date}`,
    endedBody: (name: string) =>
      `${name} is still protected. I no longer send you their alerts.`,
    endedNote: 'If they want to, they can link you again from their own phone.',
  },
  senior: {
    answering: 'Saathi is answering',
    notAnswering: 'Saathi is not answering',
    whoCalled: 'Who called?',
    dontDisturb: 'Don’t disturb',
    callFamily: 'Call family',
    fix: 'Fix this',
    whoTitle: 'Who called',
    hearAll: 'Hear all of them',
    nobody: 'Nobody called today.',
    quietTitle: 'Don’t disturb',
    quietBody: (who: string) =>
      `Your phone will stay quiet. ${who} can still reach you.`,
    quietBodyNobody: 'Your phone will stay quiet.',
    oneHour: 'For one hour',
    thisEvening: 'Until this evening',
    tomorrowMorning: 'Until tomorrow morning',
    quietUntil: (time: string) => `Quiet until ${time}`,
    turnOff: 'Turn it off now',
    familyTitle: 'Call family',
    consentYes: 'Yes, that’s fine',
    consentNo: 'No, thank you',
    consentNote: 'You can change your mind any time by telling me.',
    hearAgain: 'Hear this again',
    call: (name: string) => `Call ${name}`,
    putThrough: 'Put them through',
    notNow: 'Not now',
    and: (a: string, b: string) => `${a} and ${b}`,
  },
  // Settings (P-54 to P-58). Lines marked "not in the specs" are listed in specs/DECISIONS.md.
  set: {
    languages: {
      iSpeak: 'I speak to you in',
      callersMaySpeak: 'Callers may speak',
      myVoice: 'My voice',
      voiceRow: (name: string, description: string) =>
        `${name} — ${description}`,
      genderNote:
        'Hindi verbs change with the speaker, so each voice has a fixed gender.',
      whatCallersHear: 'What callers hear',
      // Not in the specs.
      keepOne: 'Callers need at least one language.',
      yourName: 'Your name',
      nameNotSet: 'Not set',
      nameTitle: 'What should callers call you?',
      namePlaceholder: 'Your first name',
      save: 'Save',
    },
    privacy: {
      keepRecordings: 'Keep recordings for',
      transcripts: 'Transcripts and summaries',
      dontKeep: 'Don’t keep them',
      days: (n: number) => `${n} days`,
      lostAudio:
        'I’ll still screen calls and write summaries. You won’t be able to hear what anyone said.',
      // Not in the specs: the lines under the other choices.
      keptAudio: (n: number) => `I’ll delete each recording after ${n} days.`,
      lostText:
        'I’ll still screen calls and tell you about them. You won’t be able to read them afterwards.',
      keptText: (n: number) =>
        `I’ll delete each transcript and summary after ${n} days.`,
      // Not in the specs: US-PRV-10 asks for a confirmation before choosing zero.
      confirmZeroTitle: 'Stop keeping recordings?',
      confirmZero: 'Don’t keep them',
      yourChoices: 'Your choices',
      promise:
        'No one at CallSaathi hears your calls without your say. Every time someone does, it’s logged.',
      yourData: 'Your data',
      export: 'Export everything',
      deleteRecordings: 'Delete all recordings',
      deleteAccount: 'Delete my account',
      write: 'Something wrong? Write to us',
      replyTime: 'We reply within 7 days.',
      // Not in the specs.
      deleteRecordingsBody:
        'Every recording I’ve kept is deleted. Transcripts and summaries stay. This can’t be undone.',
      recordingsDeleted: 'All recordings deleted',
    },
    forwarding: {
      checked: (ago: string) => `Checked ${ago}`,
      operator: 'Your operator',
      number: 'The number I answer on',
      testNow: 'Test it now',
      turnBackOn: 'Turn it back on',
      note: 'I check this every week and after you change your SIM.',
      // Not in the specs.
      testPassed: 'Forwarding is working',
      testFailed: 'That didn’t reach me',
      minutesAgo: (n: number) =>
        n < 1 ? 'just now' : `${n} ${n === 1 ? 'minute' : 'minutes'} ago`,
    },
    rhythm: {
      digests: 'Digests',
      preset: {
        two_hourly: 'Every two hours, 8 am to 10 pm',
        // Not in the specs: the other two presets.
        lunch_and_six: 'At lunch and at 6 pm',
        evening: 'Once a day, at 6 pm',
      },
      ownWords: 'Tell me in your own words',
      autoPlay: 'Play by itself on headphones and in the car',
      hold: 'Hold digests during my meetings',
      always: 'Always interrupt me for',
      cases: [
        'An urgent message',
        'A missed call from an important person',
        'A delivery at the door',
        'A deadline within two hours',
        'A booking waiting for your yes',
        'A scam alert',
      ],
      alwaysNote: 'Scam alerts and urgent messages always reach you.',
    },
    plan: {
      price: (rupees: number) => `₹${rupees} a month`,
      renews: (date: string) => `Renews on ${date}`,
      paidWith: (how: string) => `Paid with ${how}`,
      payingFor: 'Who you’re paying for',
      payee: (name: string, rupees?: number) =>
        rupees ? `${name} — ₹${rupees}` : name,
      payForSomeone: 'Pay for someone else',
      pause: 'Pause',
      pauseSaathi: 'Pause Saathi',
      pauseNote: 'Your rules are kept. Calls go back to ringing normally.',
      pauseSheet:
        'I’ll turn forwarding off, and test it again when you come back.',
      // Not in the specs: the three pause durations and the sheet's button.
      pauseFor: {week: '1 week', fortnight: '2 weeks', month: '1 month'},
      pauseStart: 'Pause',
      changeOrCancel: 'Change or cancel',
      changePlan: 'Change plan',
      cancel: 'Cancel',
      pausedUntil: (date: string) => `Paused until ${date}`,
      resume: 'Resume now',
    },
    export: {
      title: 'Export everything',
      body: 'Your rules, your call history, transcripts, summaries and recordings you’ve kept.',
      prepare: 'Prepare my data',
      preparing: 'This can take a few minutes',
      ready: 'Your data is ready',
      save: 'Save the file',
      // Not in the specs.
      fileTitle: 'CallSaathi export',
    },
    del: {
      title: 'Delete your account',
      consequences: (parent?: string) => [
        'Your recordings, transcripts and summaries are deleted',
        'Your rules and important contacts are deleted',
        ...(parent
          ? [`${parent}’s link to you ends, and they’ll be told`]
          : []),
        'Call forwarding is turned off, so your phone rings normally again',
        'Scam evidence under an open report is kept until the report closes',
      ],
      typeToConfirm: 'Type DELETE to confirm',
      word: 'DELETE',
      confirm: 'Delete my account',
      keep: 'Keep my account',
      turningOff: 'Turning call forwarding off',
      // Not in the specs.
      off: 'off',
      finished: 'Your account is deleted. Your phone rings normally again.',
      close: 'Close',
      dialYourself: 'dial the code',
      finishedManual: (code: string) =>
        `Your account is deleted. I can’t switch call forwarding off from here. Open the Phone app, dial ${code} and press call, or your calls will keep coming to me.`,
      copyCode: 'Copy the code',
      copied: 'Copied',
    },
  },
  actionFailed: 'I couldn’t do that. Try again.',
  undo: 'Undo',
  keyboardDone: 'Done',
  cancel: 'Cancel',
  notBuilt: (name: string) => `${name} is not built yet.`,
} as const;
