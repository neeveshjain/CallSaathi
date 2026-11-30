import {maskNumber} from '../lib/format';
import {demoCalls, manyCalls} from './mockCalls';
import {
  demoBlocked,
  demoFacts,
  demoPeople,
  demoReminders,
  demoRules,
  demoSuggestions,
} from './mockRules';
import {
  FamilyScenario,
  demoAlert,
  demoFamily,
  demoFamilyRules,
} from './mockFamily';
import {createMockOnboarding} from './mockOnboarding';
import {SeniorScenario, demoSenior, seniorScenarios} from './mockSenior';
import {demoSettings} from './mockSettings';
import {demoBookings, demoSavedReminders, demoTasks} from './mockTasks';
import {VoiceScript, createScriptedSession} from './mockVoice';
import {
  ApiClient,
  CallDetail,
  Digest,
  HomeData,
  Outcome,
  Person,
  PutThrough,
  Rule,
  RuleReceipt,
  RuleSection,
} from './types';

/**
 * One fixture per state in DESIGN_SPEC P-14 to P-17 (Home) and P-20, P-21
 * (Calls: `manyCalls` shows search, `quietToday` has history but nothing today),
 * P-18 (guardian), P-32 (quiet) and P-34 (put-through).
 */
export const scenarios = [
  'healthy',
  'firstRun',
  'brokenForwarding',
  'paymentLapsed',
  'offline',
  'outage',
  'loadError',
  'manyCalls',
  'quietToday',
  'guardian',
  'guardianBroken',
  'quiet',
  'putThroughUrgent',
  'putThroughOrdinary',
  'putThroughConnect',
  'onboarding',
  'onboardingResume',
  'guardianAlert',
  'familyInviting',
  'familySetup',
  'familyStalled',
  'familyEnded',
  'senior',
  'seniorBroken',
  'seniorEmpty',
  'seniorConsent',
  'seniorScam',
  'seniorAnnounce',
  'seniorNoticeChange',
  'seniorNoticeReminder',
  'seniorNoticeReport',
  'seniorNoticeLeft',
  'paused',
] as const;

/** Scenarios that show the senior's three-button app. */
export function isSenior(scenario: string): boolean {
  return (seniorScenarios as string[]).includes(scenario);
}

function familyKind(scenario: string): FamilyScenario {
  switch (scenario) {
    case 'guardian':
    case 'guardianAlert':
      return 'linked';
    case 'guardianBroken':
      return 'broken';
    case 'familyInviting':
      return 'inviting';
    case 'familySetup':
      return 'setting_up';
    case 'familyStalled':
      return 'stalled';
    case 'familyEnded':
      return 'ended';
    default:
      return 'none';
  }
}

/** Scenarios that show setup instead of the tabs. */
export function isOnboarding(scenario: string): boolean {
  return scenario === 'onboarding' || scenario === 'onboardingResume';
}
export type Scenario = (typeof scenarios)[number];

function todayAt(hour: number, minute: number): string {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function digests(): Digest[] {
  return [
    {
      id: 'd3',
      at: todayAt(13, 0),
      lines: [
        'Three calls.',
        'Rahul wants to meet at 7 pm.',
        'Two sales calls declined.',
      ],
      durationSec: 27,
      played: false,
    },
    {
      id: 'd2',
      at: todayAt(11, 0),
      lines: ['One call.', 'Dr Mehta’s clinic confirmed Tuesday at 11.'],
      durationSec: 14,
      played: true,
    },
    {
      id: 'd1',
      at: todayAt(9, 0),
      lines: ['Two calls.', 'Priya asked you to ring back before noon.'],
      durationSec: 16,
      played: true,
    },
  ];
}

type HomeCore = Omit<HomeData, 'priorityNames'>;

function daysAgoAt(days: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function incomingFor(scenario: Scenario): PutThrough | null {
  switch (scenario) {
    case 'putThroughUrgent':
      return {
        id: 'pt1',
        name: 'Vikram',
        relationship: 'your cousin',
        reason: 'Says it’s urgent — your uncle is in hospital',
        urgent: true,
      };
    case 'putThroughOrdinary':
      return {
        id: 'pt2',
        name: 'Courier',
        reason: 'Delivery at your gate, needs a signature',
      };
    case 'putThroughConnect':
      return {id: 'pt3', name: 'Priya Sharma', holding: true};
    default:
      return null;
  }
}

function homeFor(scenario: Scenario): HomeCore {
  switch (scenario) {
    case 'healthy':
    case 'manyCalls':
    case 'quiet':
    case 'putThroughUrgent':
    case 'putThroughOrdinary':
    case 'putThroughConnect':
    case 'familyInviting':
    case 'familySetup':
    case 'familyStalled':
    case 'familyEnded':
      return {status: {kind: 'answering'}, offline: false, digests: digests()};
    default:
      return {status: {kind: 'answering'}, offline: false, digests: digests()};
    case 'guardian':
    case 'guardianAlert':
      return {
        status: {kind: 'answering'},
        offline: false,
        digests: digests(),
        family: {
          name: 'Amma',
          number: '+919876500011',
          status: {kind: 'protected'},
          screenedThisWeek: 14,
          scamsStopped: {count: 1, lastAt: daysAgoAt(2, 14, 30)},
        },
      };
    case 'guardianBroken':
      return {
        status: {kind: 'answering'},
        offline: false,
        digests: digests(),
        family: {
          name: 'Amma',
          number: '+919876500011',
          status: {kind: 'not_answering', since: daysAgoAt(2, 9, 0)},
          screenedThisWeek: 6,
        },
      };
    case 'firstRun':
    case 'quietToday':
    case 'onboarding':
    case 'onboardingResume':
      return {status: {kind: 'answering'}, offline: false, digests: []};
    case 'brokenForwarding':
      return {
        status: {kind: 'forwarding_broken', since: todayAt(9, 12)},
        offline: false,
        digests: digests().slice(0, 1),
      };
    case 'paymentLapsed': {
      const ended = new Date(new Date().getFullYear(), 2, 3, 12).toISOString();
      return {
        status: {kind: 'payment_lapsed', endedOn: ended},
        offline: false,
        digests: digests().slice(0, 1),
      };
    }
    case 'offline':
      return {status: {kind: 'answering'}, offline: true, digests: digests()};
    case 'outage':
      return {
        status: {kind: 'outage'},
        offline: false,
        digests: digests().slice(0, 1),
        lastUpdatedAt: todayAt(11, 4),
      };
    case 'loadError':
      throw new Error('mock: load failed');
  }
}

function callsFor(scenario: Scenario): CallDetail[] {
  switch (scenario) {
    case 'firstRun':
    case 'onboarding':
    case 'onboardingResume':
      return [];
    case 'manyCalls':
      return manyCalls();
    case 'quietToday': {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      return demoCalls().filter(c => new Date(c.at) < startOfToday);
    }
    case 'loadError':
      throw new Error('mock: load failed');
    default:
      return demoCalls();
  }
}

function nameFor(call: CallDetail): string {
  if (call.callerName) {
    return call.callerName.split(' ')[0];
  }
  return call.callerNumber ? maskNumber(call.callerNumber) : 'this number';
}

function sentenceFor(outcome: Outcome, call: CallDetail): string {
  const who = nameFor(call);
  switch (outcome) {
    case 'put_through':
      return `${who} will ring your phone from now on`;
    case 'message':
      return `I’ll take a message from ${who} from now on`;
    case 'callback':
      return `I’ll offer ${who} a callback time from now on`;
    case 'declined':
      return `I’ll decline ${who} from now on`;
    case 'scam':
      return `I’ll end calls from ${who}`;
  }
}

/**
 * In-memory client for UI-first development and tests.
 * `delayMs` defaults to 300 so the skeleton never flashes (state catalogue).
 */
export function createMockClient(
  scenario: Scenario = 'healthy',
  delayMs = 300,
): ApiClient {
  const played = new Set<string>();
  const deleted = new Set<string>();
  const empty = scenario === 'firstRun' || isOnboarding(scenario);
  const failing = scenario === 'loadError';
  // Mutable copies, so a change made on one screen shows on the others.
  let rules = empty ? [] : demoRules();
  const removedRules = new Map<string, Rule>();
  const people = demoPeople();
  // Saved people who do not always get through.
  let others: Person[] = [
    {id: 'p10', name: 'Anil Deshmukh', numberCount: 1, group: 'friends'},
    {id: 'p11', name: 'Dr. Meera Rao', numberCount: 2},
    {id: 'p12', name: 'Sunita Verma', numberCount: 1, group: 'work'},
  ];
  if (empty) {
    people.priority = [];
    people.groups = [];
    people.blockedCount = 0;
    people.scope = 'none';
  }
  const removedPeople = new Map<string, (typeof people.priority)[number]>();
  let blocked = empty ? [] : demoBlocked();
  const removedBlocks = new Map<string, (typeof blocked)[number]>();
  let facts = empty ? [] : demoFacts();
  const removedFacts = new Map<string, (typeof facts)[number]>();
  let suggestions = empty ? [] : demoSuggestions();
  let reminders = demoReminders();
  let settings = demoSettings(scenario === 'brokenForwarding');
  if (scenario === 'paused') {
    const until = new Date();
    until.setDate(until.getDate() + 7);
    settings.plan.pausedUntil = until.toISOString();
  }
  const senior = demoSenior(
    isSenior(scenario) ? (scenario as SeniorScenario) : 'senior',
  );
  let family = demoFamily(familyKind(scenario));
  let familyRules = demoFamilyRules();
  let familyAlert = scenario === 'guardianAlert' ? demoAlert() : null;
  let tasks = empty ? [] : demoTasks();
  let bookings = empty ? [] : demoBookings();
  let saved = empty ? [] : demoSavedReminders();
  const removedReminders = new Map<string, (typeof saved)[number]>();
  let quietUntil: string | null = null;
  let quietEnded = false;
  if (scenario === 'quiet') {
    const until = new Date();
    until.setHours(until.getHours() + 2, 0, 0, 0);
    quietUntil = until.toISOString();
  }
  let incoming = incomingFor(scenario);
  let voiceTurn = 0;
  let nextRule = 1;
  const wait = async () => {
    if (delayMs > 0) {
      await new Promise<void>(resolve => setTimeout(resolve, delayMs));
    }
    if (failing) {
      throw new Error('mock: load failed');
    }
  };
  const find = (id: string): CallDetail => {
    const call = callsFor(scenario).find(c => c.id === id);
    if (!call || deleted.has(id)) {
      throw new Error(`mock: no call ${id}`);
    }
    return call;
  };
  const addRule = (section: RuleSection, sentence: string): RuleReceipt => {
    const ruleId = `r${nextRule++}`;
    rules = [
      {
        id: ruleId,
        section,
        sentence,
        source: 'correction',
        sourceAt: new Date().toISOString(),
        state: 'active',
      },
      ...rules,
    ];
    return {ruleId, sentence};
  };
  const sectionFor = (outcome: Outcome): RuleSection =>
    outcome === 'declined' || outcome === 'scam' ? 'decline' : 'who';
  return {
    async getHome() {
      await wait();
      const home = homeFor(scenario);
      const quietDigest: Digest[] = quietEnded
        ? [
            {
              id: 'dq',
              at: new Date().toISOString(),
              lines: [
                'One call while you were quiet.',
                'A sales call declined.',
              ],
              durationSec: 9,
              played: false,
              badge: 'quiet',
            },
          ]
        : [];
      home.digests = [...quietDigest, ...home.digests].slice(0, 3);
      return {
        ...home,
        priorityNames: people.priority.map(p => p.name.split(' ')[0]),
        quiet: quietUntil ? {until: quietUntil} : undefined,
        pendingBookings:
          scenario === 'healthy'
            ? bookings.filter(b => b.state === 'awaiting')
            : [],
        suggestedReminders:
          scenario === 'healthy' && home.digests.length > 0 ? reminders : [],
        digests: home.digests.map(d =>
          played.has(d.id) ? {...d, played: true} : d,
        ),
      };
    },
    async markDigestPlayed(id) {
      played.add(id);
    },
    async getCalls() {
      await wait();
      return callsFor(scenario)
        .filter(c => !deleted.has(c.id))
        .sort((a, b) => b.at.localeCompare(a.at));
    },
    async getCall(id) {
      await wait();
      return find(id);
    },
    async submitCorrection(callId, outcome) {
      return addRule(sectionFor(outcome), sentenceFor(outcome, find(callId)));
    },
    async markGenuine(callId) {
      return addRule('who', `I’ll allow ${nameFor(find(callId))} from now on`);
    },
    async blockCaller(callId) {
      return addRule(
        'decline',
        `I’ll decline calls from ${nameFor(find(callId))}`,
      );
    },
    async unblockCaller() {},
    async undoRule(ruleId) {
      rules = rules.filter(r => r.id !== ruleId);
    },
    async deleteCall(callId) {
      deleted.add(callId);
    },
    async restoreCall(callId) {
      deleted.delete(callId);
    },

    async getRules() {
      await wait();
      return rules;
    },
    async setRuleActive(ruleId, active) {
      rules = rules.map(r =>
        r.id === ruleId ? {...r, state: active ? 'active' : 'paused'} : r,
      );
    },
    async deleteRule(ruleId) {
      const rule = rules.find(r => r.id === ruleId);
      if (rule) {
        removedRules.set(ruleId, rule);
        rules = rules.filter(r => r.id !== ruleId);
      }
    },
    async restoreRule(ruleId) {
      const rule = removedRules.get(ruleId);
      if (rule) {
        removedRules.delete(ruleId);
        rules = [rule, ...rules];
      }
    },

    async getPeople() {
      await wait();
      return {...people, priority: [...people.priority]};
    },
    async getAllPeople() {
      await wait();
      return [
        ...people.priority.map(p => ({...p, priority: true})),
        ...others,
        ...[...removedPeople.values()],
      ].sort((a, b) => a.name.localeCompare(b.name));
    },
    async removePriority(personId) {
      const person = people.priority.find(p => p.id === personId);
      if (person) {
        removedPeople.set(personId, person);
        people.priority = people.priority.filter(p => p.id !== personId);
      }
    },
    async restorePriority(personId) {
      const other = others.find(p => p.id === personId);
      if (other) {
        others = others.filter(p => p.id !== personId);
        people.priority = [...people.priority, other];
        return;
      }
      const person = removedPeople.get(personId);
      if (person) {
        removedPeople.delete(personId);
        people.priority = [...people.priority, person];
      }
    },
    async setPersonGroup(personId, group) {
      people.priority = people.priority.map(p =>
        p.id === personId ? {...p, group} : p,
      );
    },
    async importContacts(contacts) {
      await wait();
      people.groups = people.groups.map(g =>
        g.key === 'everyone_else'
          ? {...g, count: g.count + contacts.length}
          : g,
      );
      return {added: contacts.length, updated: 0, skipped: 0};
    },
    async blockPerson(personId) {
      people.priority = people.priority.filter(p => p.id !== personId);
      people.blockedCount += 1;
    },

    async getBlocked() {
      await wait();
      return blocked;
    },
    async unblockNumber(blockId) {
      const block = blocked.find(b => b.id === blockId);
      if (block) {
        removedBlocks.set(blockId, block);
        blocked = blocked.filter(b => b.id !== blockId);
        people.blockedCount = blocked.length;
      }
    },
    async reblockNumber(blockId) {
      const block = removedBlocks.get(blockId);
      if (block) {
        removedBlocks.delete(blockId);
        blocked = [block, ...blocked];
        people.blockedCount = blocked.length;
      }
    },

    async getKnowledge() {
      await wait();
      return {facts, suggestions};
    },
    async deleteFact(factId) {
      const fact = facts.find(f => f.id === factId);
      if (fact) {
        removedFacts.set(factId, fact);
        facts = facts.filter(f => f.id !== factId);
      }
    },
    async restoreFact(factId) {
      const fact = removedFacts.get(factId);
      if (fact) {
        removedFacts.delete(factId);
        facts = [...facts, fact];
      }
    },
    async answerSuggestion(id, accept) {
      suggestions = suggestions.filter(x => x.id !== id);
      if (!accept) {
        return null;
      }
      const receipt = addRule('decline', 'No insurance calls');
      rules = rules.map(r =>
        r.id === receipt.ruleId ? {...r, source: 'noticed'} : r,
      );
      return receipt;
    },
    async answerReminder(id, save) {
      const suggested = reminders.find(r => r.id === id);
      reminders = reminders.filter(r => r.id !== id);
      if (save && suggested) {
        saved = [
          ...saved,
          {
            id: `rm-${id}`,
            text: suggested.text,
            from: suggested.from,
            at: suggested.at,
          },
        ];
      }
    },

    async getTasks() {
      await wait();
      return {tasks, bookings, activeLimit: 5};
    },
    async stopTask(taskId) {
      tasks = tasks.map(t =>
        t.id === taskId
          ? {
              ...t,
              status: 'stopped',
              stopReason: 'cancelled',
              nextAt: undefined,
            }
          : t,
      );
    },
    async resumeTask(taskId) {
      const fresh = demoTasks().find(t => t.id === taskId);
      tasks = tasks.map(t =>
        t.id === taskId
          ? {
              ...t,
              status: 'trying',
              stopReason: undefined,
              attempts: fresh?.status === 'stopped' ? [] : t.attempts,
              nextAt: new Date(Date.now() + 2 * 60000).toISOString(),
            }
          : t,
      );
    },
    async pickBookingOption(taskId, option) {
      tasks = tasks.map(t =>
        t.id === taskId
          ? {
              ...t,
              ask: option,
              status: 'calling',
              stopReason: undefined,
              offered: undefined,
            }
          : t,
      );
    },
    async leaveTask(taskId) {
      tasks = tasks.filter(t => t.id !== taskId);
    },
    async answerBooking(bookingId, approve) {
      bookings = bookings.map(b =>
        b.id === bookingId
          ? {...b, state: approve ? 'approved' : 'declined'}
          : b,
      );
    },

    async getReminders() {
      await wait();
      return [...saved].sort((a, b) => a.at.localeCompare(b.at));
    },
    async snoozeReminder(id) {
      saved = saved.map(r =>
        r.id === id
          ? {...r, at: new Date(Date.now() + 3600000).toISOString()}
          : r,
      );
    },
    async completeReminder(id) {
      const reminder = saved.find(r => r.id === id);
      if (reminder) {
        removedReminders.set(id, reminder);
        saved = saved.filter(r => r.id !== id);
      }
    },
    async restoreReminder(id) {
      const reminder = removedReminders.get(id);
      if (reminder) {
        removedReminders.delete(id);
        saved = [...saved, reminder];
      }
    },

    async startQuiet(until) {
      const max = Date.now() + 12 * 60 * 60 * 1000;
      if (new Date(until).getTime() > max + 60000) {
        throw new Error('mock: quiet sessions last 12 hours at most');
      }
      quietUntil = until;
      quietEnded = false;
    },
    async endQuiet() {
      if (quietUntil) {
        quietUntil = null;
        quietEnded = true;
      }
    },

    async getIncoming() {
      return incoming;
    },
    async answerIncoming() {
      incoming = null;
    },

    openVoiceSession(intent) {
      const until = new Date();
      until.setHours(until.getHours() + 2, 0, 0, 0);
      const addPriority: VoiceScript = {
        kind: 'action',
        utterance: 'Always put Dr Mehta through',
        readBack: ['Dr Mehta will always ring your phone.'],
        apply: () => {
          const receipt = addRule('who', 'Dr Mehta always rings');
          rules = rules.map(r =>
            r.id === receipt.ruleId ? {...r, source: 'said'} : r,
          );
        },
        done: 'Done. Dr Mehta will always ring your phone.',
      };
      const threeRules: VoiceScript = {
        kind: 'action',
        utterance:
          'I’m at work 9 to 5. Always put Amma through. No loan or credit card calls',
        readBack: [
          'You’re at work 9 am to 5 pm on weekdays',
          'Amma always rings your phone',
          'I’ll decline loan and credit card calls',
        ],
        apply: () => {
          if (rules.length === 0) {
            rules = demoRules()
              .filter(r => ['ru1', 'ru2', 'ru4'].includes(r.id))
              .map(r => ({...r, sourceAt: new Date().toISOString()}));
          }
        },
        done: 'Done. I’ve set those three rules.',
      };
      const whatDoYouKnow: VoiceScript = {
        kind: 'question',
        utterance: 'What do you know about me?',
        answer:
          'You’re at work 9 to 5 on weekdays. You’re at the gym 6 to 7 in the morning. You’re looking for a home loan this month.',
      };
      const nine = new Date();
      nine.setHours(21, 0, 0, 0);
      const keepTrying: VoiceScript = {
        kind: 'action',
        utterance: 'Keep trying Priya and tell her 7 pm works',
        readBack: [],
        draft: {
          who: 'Priya Sharma',
          number: '+919876548832',
          what: 'Tell her 7 pm works',
          mode: 'message',
          until: nine.toISOString(),
          maxAttempts: 8,
        },
        apply: () => {
          tasks = [
            {
              id: `tv${tasks.length}`,
              kind: 'retry',
              who: 'Priya Sharma',
              number: '+919876548832',
              ask: 'Tell her 7 pm works',
              status: 'trying',
              attempts: [],
              maxAttempts: 8,
              nextAt: new Date().toISOString(),
            },
            ...tasks,
          ];
        },
        done: 'I’ll keep trying Priya until 9 pm.',
      };
      const bookHaircut: VoiceScript = {
        kind: 'action',
        utterance: 'Book a haircut at Looks on Saturday after 4',
        readBack: [],
        chips: [
          'Looks Salon',
          'Haircut',
          'Saturday',
          'After 4 pm',
          'Can shift by an hour',
        ],
        apply: () => {
          tasks = [
            {
              id: `tb${tasks.length}`,
              kind: 'booking',
              who: 'Looks Salon',
              ask: 'Haircut on Saturday after 4 pm',
              status: 'calling',
              attempts: [],
              maxAttempts: 8,
            },
            ...tasks,
          ];
        },
        done: 'I’ll call Looks Salon when they open.',
      };
      const home: VoiceScript[] = [
        addPriority,
        keepTrying,
        bookHaircut,
        {
          kind: 'action',
          utterance: 'Don’t disturb me for two hours',
          readBack: [
            `Quiet for two hours. ${
              people.priority.length > 0
                ? `${people.priority[0].name.split(' ')[0]} and ${people.priority.length} others`
                : 'Anyone who says it’s urgent'
            } can still reach you.`,
          ],
          apply: () => {
            quietUntil = until.toISOString();
            quietEnded = false;
          },
          done: 'Done. I’ll keep it quiet.',
        },
        {
          kind: 'question',
          utterance: 'What did I miss?',
          answer:
            'Three calls. Rahul wants to meet at 7 pm. Two sales calls declined.',
        },
        {
          kind: 'refusal',
          utterance: 'Tell Sneha the door code is 4 4 7 1',
          text: 'I won’t store a code or password in a message.',
          reason: 'Anyone who calls could hear it.',
        },
        {kind: 'unclear', then: addPriority},
      ];
      const setup: VoiceScript = {
        ...threeRules,
        utterance:
          'I’m at work 9 to 5. Always put Amma and my manager through. No loans or credit cards',
        ask: {
          question: 'Which one is your manager?',
          options: [
            {id: 'o1', name: 'Priya Sharma', number: '+919876548832'},
            {id: 'o2', name: 'Priya Nair', number: '+919820011223'},
            {id: 'o3', name: 'Anil Kumar', number: '+919876511223'},
          ],
        },
        readBack: [
          'You’re at work 9 am to 5 pm on weekdays',
          'Amma always rings your phone',
          'Your manager always rings your phone',
          'I’ll decline loan and credit card calls',
        ],
      };
      const script =
        intent === 'knows'
          ? whatDoYouKnow
          : intent === 'rules'
            ? threeRules
            : intent === 'setup'
              ? setup
              : home[voiceTurn++ % home.length];
      return createScriptedSession(script, delayMs === 0 ? 0 : 160);
    },

    async getFamily() {
      await wait();
      return family;
    },
    async inviteParent(name) {
      family = {state: 'inviting', name, language: 'Hindi'};
    },
    async resendInvite() {},
    async getFamilyAlert() {
      return familyAlert;
    },
    async dismissFamilyAlert() {
      familyAlert = null;
    },
    async getFamilyRules() {
      await wait();
      return familyRules;
    },
    async setFamilyRuleActive(ruleId, active) {
      const rule = familyRules.find(r => r.id === ruleId);
      familyRules = familyRules.map(r =>
        r.id === ruleId ? {...r, state: active ? 'active' : 'paused'} : r,
      );
      const verb = active ? 'turned on' : 'paused';
      return {told: `Rohan ${verb} “${rule?.sentence ?? ''}”.`};
    },

    async getSettings() {
      await wait();
      return settings;
    },
    async updateSettings(patch) {
      settings = {...settings, ...patch};
      return settings;
    },
    async prepareExport() {
      if (delayMs > 0) {
        await new Promise<void>(resolve => setTimeout(resolve, delayMs * 8));
      }
    },
    async deleteRecordings() {},
    async deactivateForwarding() {
      if (delayMs > 0) {
        await new Promise<void>(resolve => setTimeout(resolve, delayMs * 3));
      }
      return true;
    },
    async deleteAccount() {},

    async getSenior() {
      await wait();
      return {...senior, calls: [...senior.calls]};
    },
    async answerSeniorPrompt() {
      senior.prompt = null;
    },
    async seniorStartQuiet(until) {
      senior.quietUntil = until;
    },
    async seniorEndQuiet() {
      senior.quietUntil = undefined;
    },

    onboarding: createMockOnboarding({
      delayMs,
      resumeAt: scenario === 'onboardingResume' ? 'forwarding' : null,
      // One SIM, so setup does not ask "Which number should I protect?".
      // An app cannot read a phone's SIMs without native Android code, so
      // that screen has nothing real to show yet (specs/DECISIONS.md D-91).
      sims: [{slot: 1, operator: 'Jio', last4: '4471'}],
    }),
  };
}
