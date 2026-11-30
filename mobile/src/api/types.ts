/**
 * Shapes the app reads from app-api. During UI-first development these are
 * served by the mock client; the REST client replaces it without screen changes.
 */

/** Drives the StateLine. There is no neutral or unknown status (US-REC-1). */
export type ServiceStatus =
  | {kind: 'answering'}
  | {kind: 'forwarding_broken'; since: string}
  | {kind: 'payment_lapsed'; endedOn: string}
  | {kind: 'outage'};

export type Digest = {
  id: string;
  /** ISO time the digest was prepared. */
  at: string;
  /** One sentence per line, in the fixed digest order (SUM-6). */
  lines: string[];
  durationSec: number;
  played: boolean;
  /** quiet: prepared when Do Not Disturb ended (DND-9). */
  badge?: 'quiet' | 'held' | 'on_demand';
  /** The digest spoken aloud, where speech is available. */
  audio?: AudioRef;
  /**
   * The same digest one call at a time, newest first. When present the
   * card shows each call as its own entry with its time.
   */
  calls?: DigestCall[];
};

export type DigestCall = {
  id: string;
  at: string;
  /** A saved name, the name the caller gave, or a masked number. */
  who: string;
  text: string;
  tone?: 'scam' | 'declined';
};

export type HomeData = {
  status: ServiceStatus;
  /** True when the data below came from cache because the device is offline. */
  offline: boolean;
  /** Today's digests, newest first. Empty when nothing has happened (SUM-1). */
  digests: Digest[];
  /** Set when the digests may be stale, e.g. during an outage. */
  lastUpdatedAt?: string;
  /** Reminders suggested from calls, awaiting a yes or no (TSK-2). */
  suggestedReminders?: SuggestedReminder[];
  /** Bookings waiting for a yes (APT-4). */
  pendingBookings?: Booking[];
  /** Set while Do Not Disturb is on. Every session has an end (DND-8). */
  quiet?: {until: string};
  /** First names of priority contacts, who ring in every mode. */
  priorityNames: string[];
  /** Server settings that are not set, each of which switches a feature
   *  off (for example OPENAI_API_KEY). Absent when all are set. */
  keysNotSet?: string[];
  /** True when every call and person shown is invented: the server was
   *  started with no configuration, to be looked around in. */
  demo?: boolean;
  /** Guardian accounts only: the linked parent, pinned under the state line. */
  family?: FamilySummary;
};

/**
 * All a guardian sees by default: status, counts and flags. No caller
 * names, no transcripts, no recordings (SEN-4).
 */
export type FamilySummary = {
  name: string;
  number: string;
  status: {kind: 'protected'} | {kind: 'not_answering'; since: string};
  screenedThisWeek: number;
  scamsStopped?: {count: number; lastAt: string};
};

/** What a retry task will do, shown before the user says Start (RTY-1). */
export type TaskDraft = {
  who: string;
  number: string;
  /** The message in the user's own words. */
  what: string;
  mode: 'message' | 'connect';
  until: string;
  maxAttempts: number;
};

export type Task = {
  id: string;
  kind: 'retry' | 'booking';
  /** The person or business being called. */
  who: string;
  number?: string;
  /** The task in the user's own words. */
  ask: string;
  status: 'trying' | 'calling' | 'paused' | 'reached' | 'stopped';
  /** One entry per attempt made; `failed` marks one that went wrong. */
  attempts: {failed?: boolean}[];
  maxAttempts: number;
  nextAt?: string;
  /** Quiet hours: no calls between 9 pm and 8 am (RTY-4). */
  pausedUntil?: string;
  /** Something worth saying about the last attempt. */
  note?: 'wrong_person' | 'voicemail' | 'menu';
  /** What the person said, quoted, once reached (RTY-7). */
  reply?: string;
  /** Why it stopped, always stated in words (RTY-9). */
  stopReason?: 'they_called' | 'cancelled' | 'limit' | 'no_fit';
  /** Booking only: what the business offered when nothing fitted (APT-9). */
  offered?: string[];
};

export type Booking = {
  id: string;
  at: string;
  minutes: number;
  who: string;
  number: string;
  why: string;
  where: string;
  state: 'awaiting' | 'approved' | 'declined' | 'moved' | 'expired';
  /** Set when the caller moved it: the time it used to be. */
  previousAt?: string;
};

export type TasksData = {
  tasks: Task[];
  bookings: Booking[];
  /** At most this many tasks may run at once (RTY-11). */
  activeLimit: number;
};

export type Reminder = {
  id: string;
  text: string;
  /** Whose call it came from, when it came from a call. */
  from?: string;
  at: string;
};

/** What a guardian is told when a scam call to their parent is stopped. */
export type ScamAlert = {
  id: string;
  /** The protected person. */
  name: string;
  number: string;
  at: string;
  /** The claim and the ask, in one plain paragraph (SCM-4). */
  text: string;
  claimed: string;
  askedFor: string;
  audio?: AudioRef;
  durationSec: number;
};

/** Counts and flags for one day. Never names, numbers or transcripts (SEN-4). */
export type DailySummary = {
  day: string;
  screened: number;
  putThrough: number;
  messages: number;
  salesDeclined: number;
  suspicious: number;
  /** The claim made in a suspicious call, never the transcript (SCM-13). */
  claim?: string;
};

export type SetupMirrorStep = {
  key: 'language' | 'consent' | 'forwarding' | 'test';
  status: 'done' | 'current' | 'pending';
  /** e.g. the language chosen. */
  detail?: string;
};

/** Where a guardian stands with the parent they protect. */
export type FamilyData =
  | {state: 'none'}
  | {state: 'inviting'; name: string; language: string}
  | {
      state: 'setting_up';
      name: string;
      number: string;
      operator: Operator;
      steps: SetupMirrorStep[];
      /** Minutes without progress, when setup looks stuck. */
      stalledMinutes?: number;
    }
  | {
      state: 'linked';
      summary: FamilySummary;
      week: {screened: number; scamAt?: string; suspicious: number};
      /** When the parent gave spoken consent (SEN-3). */
      allowedOn: string;
      members: {name: string; addedBy: string; at: string}[];
      maxMembers: number;
      daily?: DailySummary;
      lastAlert?: ScamAlert;
    }
  | {state: 'ended'; name: string; endedOn: string};

/** A call the agent is putting through, shown before the user answers. */
export type PutThrough = {
  id: string;
  name: string;
  relationship?: string;
  reason?: string;
  /** The caller claimed urgency: the reason is drawn in attention. */
  urgent?: boolean;
  /** Connect mode from a retry task: the person is holding (RTY-8). */
  holding?: boolean;
};

export type VoiceState =
  | {phase: 'listening'; transcript: string}
  | {phase: 'thinking'; transcript: string}
  | {phase: 'speaking'; text: string}
  /** One sentence per rule or action, read back before anything applies. */
  | {phase: 'confirming'; readBack: string[]}
  /** Not understood. The session returns to listening by itself. */
  | {phase: 'error'}
  | {phase: 'refusal'; text: string; reason: string}
  /** A retry task read back in full before any call is placed (P-36). */
  | {phase: 'confirmingTask'; draft: TaskDraft}
  /** An outbound booking read back before calling the business (P-38). */
  | {phase: 'confirmingBooking'; chips: string[]}
  /** One clarifying question, never two in a row (SET-4). */
  | {phase: 'choosing'; question: string; options: VoiceOption[]}
  | {phase: 'done'};

export type VoiceOption = {id: string; name: string; number: string};

/** Where the overlay was opened from, as a hint to the agent. */
export type VoiceIntent = 'home' | 'rules' | 'knows' | 'setup';

/**
 * One spoken exchange with the agent. The app only renders states and
 * sends the user's taps; capture, recognition and speech live behind this.
 */
export interface VoiceSession {
  subscribe(listener: (state: VoiceState) => void): () => void;
  /** "Tap to stop": the user has finished speaking. */
  stopListening(): void;
  /** Answer a read-back: "Yes, do it" or "No, change it". */
  confirm(yes: boolean): void;
  /** Start listening again after a refusal, or "Say it again". */
  retry(): void;
  /** Answer a clarifying question by picking one option. */
  choose(optionId: string): void;
  /** "Type instead": the same sentence, typed. */
  sendText(text: string): void;
  /** Stop the agent speaking, or abandon the session. No side effects. */
  close(): void;
}

/** Every handled call ends in exactly one of these (SCR-5). */
export type Outcome =
  'put_through' | 'message' | 'callback' | 'declined' | 'scam';

export type CallFlag =
  /** Handled by the recorded greeting because the service was down. */
  | 'degraded'
  /** The user's phone was off or out of coverage. */
  | 'unreachable'
  /** The caller objected to recording. */
  | 'audio_not_kept'
  /** Guarded put-through: the agent stayed on the line and cut in. */
  | 'guarded'
  /** The caller spoke a language the agent does not support yet. */
  | 'language_unsupported';

/**
 * A local asset id (mock), a URL, or a URL with the headers needed to
 * fetch it (app-api: the recording is behind the app's token).
 */
export type AudioRef =
  number | string | {uri: string; headers?: Record<string, string>};

export type CallSummary = {
  id: string;
  at: string;
  /** Contact name when the number is saved. */
  callerName?: string;
  /** E.164. Absent when the network withheld it. */
  callerNumber?: string;
  outcome: Outcome;
  /** Set when the scam detector flagged the call. */
  scamTier?: 'likely' | 'suspicious';
  /** Special cases drawn differently from an ordinary flag (P-23). */
  scamVariant?: 'impersonation' | 'institution';
  category?: 'sales';
  /** One line, in the user's language. Never invents detail (MSG-8). */
  gist?: string;
  durationSec: number;
  audio?: AudioRef;
  /** The caller's language, when it is not the user's. */
  language?: {own: string; english: string};
  flags: CallFlag[];
};

export type TranscriptSegment = {text: string; uncertain?: boolean};
export type TranscriptTurn = {
  speaker: 'agent' | 'caller';
  segments: TranscriptSegment[];
};

export type CallDetail = CallSummary & {
  /** How the caller is labelled in the transcript. */
  callerLabel: string;
  /** English name of the user's own language, for the summary tab. */
  userLanguage: string;
  message?: {
    who?: string;
    body?: string;
    /** ISO time or deadline the caller mentioned. */
    when?: string;
    /** A different number to ring back, E.164. */
    callbackNumber?: string;
    callbackSameNumber?: boolean;
  };
  /** In the user's language. */
  transcript?: TranscriptTurn[];
  /** The caller's own words, when the call was in another language. */
  originalTranscript?: TranscriptTurn[];
  scam?: {
    claimed: string;
    askedFor: string;
    blockedUntil?: string;
    /** The saved contact the caller claimed to be (SCM-10). */
    savedContact?: {name: string; number: string};
  };
};

export type RuleSection = 'hours' | 'who' | 'decline' | 'say' | 'book';

/** Where a rule or fact came from. Nothing appears from nowhere (CTX-2). */
export type Source = 'said' | 'calendar' | 'noticed' | 'call' | 'correction';

export type Rule = {
  id: string;
  section: RuleSection;
  /** The rule in the user's own words. Custom messages quote the message. */
  sentence: string;
  source: Source;
  sourceAt: string;
  /** Extra qualifier shown after the source, e.g. "weekdays". */
  detail?: string;
  state: 'active' | 'paused' | 'expired' | 'needs_permission';
  expiresAt?: string;
  /** An interest "closes"; everything else "expires". */
  expiryKind?: 'expires' | 'closes';
  /** Who a more specific rule applies to, when this one is overridden. */
  overriddenFor?: string;
  needsPermission?: 'contacts' | 'calendar';
};

export type GroupKey =
  'family' | 'friends' | 'work' | 'clients' | 'services' | 'everyone_else';

export type Person = {
  id: string;
  name: string;
  relationship?: string;
  numberCount: number;
  group?: GroupKey;
  /** Asked not to be called by the agent (RTY-10). */
  optedOut?: boolean;
  /** Always gets through. Set only in the list of everyone. */
  priority?: boolean;
};

/** How much of the phone book the user chose to share (US-ONB-5). */
export type ContactScope = 'priority' | 'groups' | 'all' | 'none';

export type PeopleData = {
  scope: ContactScope;
  priority: Person[];
  groups: {key: GroupKey; count: number}[];
  blockedCount: number;
};

/** One person from the phone's address book: a name and numbers only. */
export type PhoneContact = {name: string; numbers: string[]};

export type ImportResult = {
  /** People who were not saved before. */
  added: number;
  /** People already saved whose name or numbers changed. */
  updated: number;
  /** Rows with no usable name or number. */
  skipped: number;
};

export type BlockedNumber = {
  id: string;
  number: string;
  reason: 'scam' | 'user';
  blockedAt: string;
  /** Scam blocks lapse after 30 days (SCM-7). */
  until?: string;
};

export type FactSection = 'hours' | 'routines' | 'interests' | 'expected';

export type Fact = {
  id: string;
  section: FactSection;
  text: string;
  source: Source;
  sourceAt?: string;
  /** An expected call not yet matched: when the wait began, in words. */
  waitingSince?: string;
  conflictsWithCalendar?: boolean;
};

/** An inferred fact that stays a question until the user agrees (CTX-3). */
export type Suggestion = {id: string; observation: string; question: string};

export type KnowledgeData = {facts: Fact[]; suggestions: Suggestion[]};

/** A commitment heard in a call, offered as a reminder (TSK-1). */
export type SuggestedReminder = {
  id: string;
  from: string;
  text: string;
  at: string;
};

/** A rule created by a tap. `sentence` is the rule in plain words. */
export type RuleReceipt = {ruleId: string; sentence: string};

export interface ApiClient {
  /** True for the real backend: the app then polls for calls as they happen. */
  live?: boolean;
  /** Real backend only: false once setup has been finished. */
  needsSetup?(): Promise<boolean>;
  /** Hands the prepared export to the phone's share sheet, where built. */
  exportFile?(): string | null;

  getHome(): Promise<HomeData>;
  markDigestPlayed(id: string): Promise<void>;
  /** Newest first, within the retention window. */
  getCalls(): Promise<CallSummary[]>;
  getCall(id: string): Promise<CallDetail>;
  /** "What should I have done?" The correction becomes a rule (SCR-10). */
  submitCorrection(callId: string, outcome: Outcome): Promise<RuleReceipt>;
  /** "This was real": allow a flagged number (SCM-9). */
  markGenuine(callId: string): Promise<RuleReceipt>;
  blockCaller(callId: string): Promise<RuleReceipt>;
  unblockCaller(callId: string): Promise<void>;
  undoRule(ruleId: string): Promise<void>;
  deleteCall(callId: string): Promise<void>;
  restoreCall(callId: string): Promise<void>;

  getRules(): Promise<Rule[]>;
  /** Switching a rule off pauses it; it is never deleted by the switch. */
  setRuleActive(ruleId: string, active: boolean): Promise<void>;
  deleteRule(ruleId: string): Promise<void>;
  restoreRule(ruleId: string): Promise<void>;

  getPeople(): Promise<PeopleData>;
  /** Every saved person, by name, for choosing who always gets through. */
  getAllPeople(): Promise<Person[]>;
  removePriority(personId: string): Promise<void>;
  restorePriority(personId: string): Promise<void>;
  setPersonGroup(personId: string, group: GroupKey): Promise<void>;
  blockPerson(personId: string): Promise<void>;
  /** Saves people from the phone's address book, so callers are named. */
  importContacts(contacts: PhoneContact[]): Promise<ImportResult>;

  getBlocked(): Promise<BlockedNumber[]>;
  unblockNumber(blockId: string): Promise<void>;
  reblockNumber(blockId: string): Promise<void>;

  getKnowledge(): Promise<KnowledgeData>;
  deleteFact(factId: string): Promise<void>;
  restoreFact(factId: string): Promise<void>;
  /** Yes turns the observation into a rule; no dismisses it. */
  answerSuggestion(id: string, accept: boolean): Promise<RuleReceipt | null>;
  /** Nothing is saved by silence: only an explicit yes saves (TSK-2). */
  answerReminder(id: string, save: boolean): Promise<void>;

  /** Do Not Disturb. `until` is required and at most 12 hours away. */
  startQuiet(until: string): Promise<void>;
  endQuiet(): Promise<void>;

  /** A put-through ringing now, if any. */
  getIncoming(): Promise<PutThrough | null>;
  answerIncoming(id: string, choice: 'answer' | 'message'): Promise<void>;

  openVoiceSession(intent: VoiceIntent): VoiceSession;

  getTasks(): Promise<TasksData>;
  stopTask(taskId: string): Promise<void>;
  /** Undo a stop, or "Try again tomorrow". */
  resumeTask(taskId: string): Promise<void>;
  /** Nothing fitted: book one of the options the business offered. */
  pickBookingOption(taskId: string, option: string): Promise<void>;
  /** Nothing fitted: leave it. Nothing was booked. */
  leaveTask(taskId: string): Promise<void>;
  answerBooking(bookingId: string, approve: boolean): Promise<void>;

  getReminders(): Promise<Reminder[]>;
  /** "Later": ask again in an hour. */
  snoozeReminder(id: string): Promise<void>;
  completeReminder(id: string): Promise<void>;
  restoreReminder(id: string): Promise<void>;

  getFamily(): Promise<FamilyData>;
  /** Texts the parent a link. Their own spoken consent comes next. */
  inviteParent(name: string, number: string): Promise<void>;
  resendInvite(): Promise<void>;
  /** A scam alert the guardian has not yet seen, if any. */
  getFamilyAlert(): Promise<ScamAlert | null>;
  dismissFamilyAlert(id: string): Promise<void>;
  /** The parent's rules, editable remotely with their knowledge (SEN-10). */
  getFamilyRules(): Promise<Rule[]>;
  /** Resolves with the sentence spoken to the parent about the change. */
  setFamilyRuleActive(ruleId: string, active: boolean): Promise<{told: string}>;

  getSettings(): Promise<Settings>;
  /** Applies a partial change and resolves with the settings as they now stand. */
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
  /** Builds the export file. Resolves when it is ready to save (US-PRV-6). */
  prepareExport(): Promise<void>;
  deleteRecordings(): Promise<void>;
  /**
   * Turns off one forwarding condition on the operator (US-ACC-7).
   * False when the app cannot do it and the user must dial the code.
   */
  deactivateForwarding(condition: ForwardCondition): Promise<boolean>;
  deleteAccount(): Promise<void>;

  /** Senior mode: everything the senior's three-button app shows. */
  getSenior(): Promise<SeniorData>;
  /** Answers the full-screen prompt on show; `choice` is the button's key. */
  answerSeniorPrompt(id: string, choice: string): Promise<void>;
  seniorStartQuiet(until: string): Promise<void>;
  seniorEndQuiet(): Promise<void>;

  onboarding: OnboardingApi;
}

export type SeniorCall = {
  id: string;
  who: string;
  gist: string;
  /** The time in words, e.g. "This morning". Never a small timestamp. */
  when: string;
  audio?: AudioRef;
  /** A stopped scam: one calm line, no play button, no actions. */
  scam?: boolean;
};

/** A full-screen card that takes over the senior's app, spoken as it appears. */
export type SeniorPrompt =
  | {kind: 'consent'; id: string; title: string; body: string}
  | {
      kind: 'scam';
      id: string;
      /** The resolution comes first, never the threat (US-SCM-17). */
      text: string;
      reassurance: string;
      guardian: {name: string; number: string};
      audio?: AudioRef;
    }
  | {kind: 'announce'; id: string; text: string; always: string}
  | {
      kind: 'notice';
      id: string;
      icon: 'person' | 'shield' | 'bell';
      title: string;
      body: string;
      primary: {key: string; label: string};
      secondary?: {key: string; label: string};
    };

export type SeniorData = {
  answering: boolean;
  quietUntil?: string;
  /** Who can still reach her while it is quiet. */
  reachable: string[];
  family: {id: string; name: string; number: string}[];
  calls: SeniorCall[];
  prompt: SeniorPrompt | null;
};

export type LanguageCode = 'hi' | 'hinglish' | 'en';
export type PermissionKind =
  'microphone' | 'screening' | 'contacts' | 'notifications';
export type Operator = 'Jio' | 'Airtel' | 'Vi' | 'BSNL';
/** The three conditional-forwarding settings (ADR-001). */
export type ForwardCondition = 'busy' | 'no_answer' | 'unreachable';
export type Sim = {slot: number; operator: Operator; last4: string};

export type OnboardingStep =
  | 'promise'
  | 'verify'
  | 'language'
  | 'consent'
  | 'perm_microphone'
  | 'perm_screening'
  | 'perm_contacts'
  | 'perm_notifications'
  | 'sim'
  | 'forwarding'
  | 'test'
  | 'teach'
  | 'name'
  | 'demo'
  | 'done';

export type ConsentChoices = {
  contacts: boolean;
  calendar: boolean;
  family: boolean;
  improve: boolean;
};

/** What setup needs from the backend and from the phone itself. */
export interface OnboardingApi {
  /**
   * True when the phone cannot switch forwarding on by itself, so the user
   * dials each code and places the test call. That is every iPhone, and
   * Android until the native dialling module exists.
   */
  guided: boolean;
  /** The step to resume at, when the user left mid-setup (US-ONB-12). */
  getResume(): Promise<OnboardingStep | null>;
  saveProgress(step: OnboardingStep): Promise<void>;
  sendCode(number: string): Promise<void>;
  verifyCode(code: string): Promise<'ok' | 'wrong' | 'expired'>;
  setLanguage(code: LanguageCode): Promise<void>;
  saveConsent(choices: ConsentChoices): Promise<void>;
  /** Shows the system dialog. Resolves true when granted. */
  requestPermission(kind: PermissionKind): Promise<boolean>;
  setContactScope(scope: ContactScope): Promise<void>;
  getSims(): Promise<Sim[]>;
  /** Dials the operator's code for one condition. False when it is refused.
   *  Not used when `guided` is true. */
  activateForwarding(
    condition: ForwardCondition,
    operator: Operator,
  ): Promise<boolean>;
  /** The exact code to dial by hand for one condition (US-ONB-8). */
  manualCode(condition: ForwardCondition): string;
  /**
   * Proves forwarding works. When `guided` is false it rings the user's
   * phone; when true it waits for the call the user places themselves.
   * Either way it resolves only when a real call has reached the agent,
   * or has failed to.
   */
  placeTestCall(
    operator: Operator,
  ): Promise<'success' | 'no_forward' | 'timeout'>;
  /**
   * Saves the name callers hear. `soundsLike` is the name typed the way
   * it sounds, when the agent said the spelling wrongly.
   */
  setName(name: string, soundsLike?: string): Promise<void>;
  /**
   * Audio of the agent saying the user's name (SET-11): pass the name, or
   * how it sounds. With no text it is a short sample of a voice, and
   * `voiceId` picks which voice.
   */
  namePreview(text?: string, voiceId?: string): AudioRef;
  /** The greeting callers will hear, and its audio (US-ONB-10). */
  greeting(name: string): {text: string; audio: AudioRef; durationSec: number};
  complete(): Promise<void>;
}

/** Days to keep something. 0 means it is never written to storage at all. */
export type Retention = 0 | 7 | 30 | 90;

export type Voice = {
  id: string;
  name: string;
  /** In the words callers hear, e.g. "a woman's voice". */
  description: string;
  language: LanguageCode;
};

export type RhythmPreset = 'two_hourly' | 'lunch_and_six' | 'evening';

export type Settings = {
  userName: string;
  /** The language the agent speaks to the user in. */
  language: LanguageCode;
  /** Languages callers may speak; set separately, never merged (LNG-4). */
  callerLanguages: LanguageCode[];
  voiceId: string;
  voices: Voice[];
  audioRetention: Retention;
  transcriptRetention: Retention;
  choices: ConsentChoices;
  forwarding: {
    operator: Operator;
    /** The number the agent answers on. */
    number: string;
    checkedAt: string;
    conditions: Record<ForwardCondition, 'done' | 'failed'>;
  };
  rhythm: {preset: RhythmPreset; autoPlay: boolean; holdInMeetings: boolean};
  plan: {
    pricePerMonth: number;
    renewsOn: string;
    paidWith: string;
    payees: {name: string; price?: number}[];
    pausedUntil?: string;
  };
};
