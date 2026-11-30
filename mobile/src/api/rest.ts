import {createMicRecorder, Recorder} from '../lib/recorder';
import {createLiveVoiceSession, VoiceReply} from './liveVoice';
import {
  ApiClient,
  BlockedNumber,
  CallDetail,
  CallSummary,
  ForwardCondition,
  HomeData,
  KnowledgeData,
  OnboardingApi,
  Outcome,
  ImportResult,
  PeopleData,
  Person,
  PutThrough,
  Reminder,
  Rule,
  RuleReceipt,
  Settings,
} from './types';

export type RestConfig = {
  /** Where the Go server is, e.g. "http://192.168.1.3:3000". */
  baseUrl: string;
  /** APP_API_TOKEN from the backend's .env. */
  token: string;
  /**
   * Serves everything the backend does not have yet: tasks, family, what
   * Saathi knows, the voice overlay, the account steps of setup. Pass an
   * empty mock so those screens show their empty states, not invented data.
   */
  fallback: ApiClient;
  /** The number calls are forwarded to, in any common form. */
  agentNumber?: string;
  fetchImpl?: typeof fetch;
  /** How long to wait for the user's test call, and how often to look. */
  testCall?: {timeoutMs: number; everyMs: number};
  /** The microphone; replaced in tests. */
  recorder?: () => Recorder;
  /** Plays speech from an address; returns a function that stops it. */
  play?: (source: {uri: string; headers: Record<string, string>}) => () => void;
};

/** Plays through expo-audio, loaded lazily so tests and web still start. */
type ExpoAudio = typeof import('expo-audio');
function playWithExpo(source: {
  uri: string;
  headers: Record<string, string>;
}): () => void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy on purpose
    const audio = require('expo-audio') as ExpoAudio;
    const player = audio.createAudioPlayer(source);
    player.play();
    return () => {
      try {
        player.pause();
        player.remove();
      } catch {
        // Already released.
      }
    };
  } catch {
    return () => {};
  }
}

/** The three standard codes that switch conditional forwarding on. */
export function forwardingCode(
  condition: ForwardCondition,
  number: string,
): string {
  switch (condition) {
    case 'busy':
      return `**67*${number}#`;
    case 'no_answer':
      return `**61*${number}**15#`;
    case 'unreachable':
      return `**62*${number}#`;
  }
}

/** The one standard code that switches every kind of forwarding off. */
export const FORWARDING_OFF_CODE = '##002#';

/**
 * The two settings from mobile/.env. Expo replaces these `process.env`
 * references with their values when it builds the app, so they must be
 * written out in full exactly like this.
 */
const fromBuild = {
  baseUrl: process.env.EXPO_PUBLIC_API_URL,
  token: process.env.EXPO_PUBLIC_API_TOKEN,
  agentNumber: process.env.EXPO_PUBLIC_AGENT_NUMBER,
};

type PageSettings = {apiUrl?: string; apiToken?: string; agentNumber?: string};

/**
 * In a browser the Go server serves the app and hands the page the same
 * three settings as `window.__CALLSAATHI__` (internal/httpx/web.go), so
 * one build works with whatever token the server was started with.
 * Settings from mobile/.env win when both are present.
 */
export function restSettings(
  page: PageSettings | undefined = (
    globalThis as {__CALLSAATHI__?: PageSettings}
  ).__CALLSAATHI__,
  build: typeof fromBuild = fromBuild,
): {baseUrl?: string; token?: string; agentNumber?: string} {
  return {
    baseUrl: build.baseUrl || page?.apiUrl,
    token: build.token || page?.apiToken,
    agentNumber: build.agentNumber || page?.agentNumber,
  };
}

/** Returns null when the app should run on mock data. */
export function restConfigFromEnv(
  env: {
    baseUrl?: string;
    token?: string;
    agentNumber?: string;
  } = restSettings(),
): {baseUrl: string; token: string; agentNumber?: string} | null {
  return env.baseUrl && env.token
    ? {baseUrl: env.baseUrl, token: env.token, agentNumber: env.agentNumber}
    : null;
}

/** How many people one import request carries. */
const IMPORT_BATCH = 500;

/**
 * The real client. Home, Calls, Rules, People, blocked numbers, Do Not
 * Disturb, settings, recordings, export and account deletion come from
 * the Go server; the rest still comes from `fallback`.
 */
export function createRestClient({
  baseUrl,
  token,
  fallback,
  agentNumber,
  fetchImpl = fetch,
  testCall = {timeoutMs: 120000, everyMs: 2000},
  recorder = createMicRecorder,
  play = playWithExpo,
}: RestConfig): ApiClient {
  const root = baseUrl.replace(/\/+$/, '');
  // Which digests have been played is remembered for this run of the app.
  const played = new Set<string>();

  async function request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const res = await fetchImpl(root + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : {'Content-Type': 'application/json'}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`${method} ${path} failed with ${res.status}`);
    }
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  }

  const id = encodeURIComponent;
  const auth = {Authorization: `Bearer ${token}`};

  /** Sends a recording to be turned into text. The server keeps none of it. */
  async function transcribe(uri: string): Promise<string> {
    const form = new FormData();
    // React Native's FormData takes a file as its address, name and type.
    form.append('audio', {
      uri,
      name: 'say.m4a',
      type: 'audio/m4a',
    } as unknown as Blob);
    const res = await fetchImpl(root + '/v1/voice/transcribe', {
      method: 'POST',
      headers: auth,
      body: form,
    });
    if (!res.ok) {
      throw new Error(`transcribe failed with ${res.status}`);
    }
    return ((await res.json()) as {text: string}).text;
  }

  // A recording is fetched with the app's token, so it is handed to the
  // player as an address plus the header, never as a bare link.
  const withAudio = <T extends CallSummary>(call: T): T =>
    typeof call.audio === 'string'
      ? {
          ...call,
          audio: {
            uri: root + call.audio,
            headers: auth,
          },
        }
      : call;

  // What this run of the app changed in settings the server does not keep
  // (the plan and the forwarding state), and the last export prepared.
  let localSettings: Partial<Settings> = {};
  let exported: string | null = null;

  async function readSettings(server: Partial<Settings>): Promise<Settings> {
    const defaults = await fallback.getSettings();
    return {
      ...defaults,
      ...server,
      forwarding: {
        ...defaults.forwarding,
        ...(agentNumber ? {number: agentNumber} : {}),
        ...localSettings.forwarding,
      },
      plan: {...defaults.plan, ...localSettings.plan},
    };
  }

  let enteredNumber: string | null = null;

  // Setup on a real phone. The account steps (code, language, consent) are
  // still simulated; forwarding and the test call are real.
  const onboarding: OnboardingApi = {
    ...fallback.onboarding,
    guided: true,
    // The phone's SIMs cannot be read without native code, so no SIM picker.
    getSims: async () => [],
    // The user's own number reaches the server from here, once the code
    // they were sent is accepted. It is not in any settings file.
    async sendCode(number) {
      enteredNumber = number;
      await fallback.onboarding.sendCode(number);
    },
    async verifyCode(code) {
      const result = await fallback.onboarding.verifyCode(code);
      if (result === 'ok' && enteredNumber) {
        await request<void>('PUT', '/v1/account/number', {
          number: enteredNumber,
        });
      }
      return result;
    },
    // The greeting as the agent really says it, spoken in the chosen
    // voice. With no name set yet it names nobody.
    greeting(name) {
      const text = name
        ? `Hello, I’m ${name}’s AI assistant on a recorded line. May I know what this is about?`
        : 'Hello, this is an AI assistant answering this phone on a recorded line. May I know what this is about?';
      return {
        text,
        audio: {
          uri: `${root}/v1/voice/speak?text=${id(text)}`,
          headers: auth,
        },
        durationSec: 5,
      };
    },
    setLanguage: code =>
      request<void>('PATCH', '/v1/settings', {language: code}),
    setName: (name, soundsLike) =>
      request<void>('PATCH', '/v1/settings', {
        userName: name,
        spokenName: soundsLike ?? '',
      }),
    // The agent really saying the name, as callers will hear it; or, with
    // no name, a short sample of one voice.
    namePreview(text, voiceId) {
      const said = text?.trim()
        ? `Hello, I’m ${text.trim()}’s AI assistant.`
        : 'Hello, I’m your AI assistant.';
      const voice = voiceId
        ? `&voice=${voiceId.includes('vikram') ? 'man' : 'woman'}`
        : '';
      return {
        uri: `${root}/v1/voice/speak?text=${id(said)}${voice}`,
        headers: auth,
      };
    },
    async complete() {
      await request<void>('PUT', '/v1/setup', {done: true});
    },
    manualCode: condition =>
      agentNumber
        ? forwardingCode(condition, agentNumber)
        : fallback.onboarding.manualCode(condition),
    // Waits for a call to reach the agent: the user rings their own number
    // from another phone and declines it. Nothing else proves forwarding.
    async placeTestCall() {
      const since = new Date().toISOString();
      const deadline = Date.now() + testCall.timeoutMs;
      for (;;) {
        try {
          const {reached} = await request<{reached: boolean}>(
            'GET',
            `/v1/forwarding/check?since=${id(since)}`,
          );
          if (reached) {
            return 'success';
          }
        } catch {
          // The server may be briefly unreachable; keep waiting.
        }
        if (Date.now() >= deadline) {
          return 'timeout';
        }
        await new Promise(resolve => setTimeout(resolve, testCall.everyMs));
      }
    },
  };

  return {
    ...fallback,
    onboarding,
    live: true,
    needsSetup: async () =>
      !(await request<{done: boolean}>('GET', '/v1/setup')).done,
    exportFile: () => exported,

    async getHome() {
      const home = await request<HomeData>('GET', '/v1/home');
      return {
        ...home,
        digests: home.digests.map(d => ({
          ...d,
          played: d.played || played.has(d.id),
          ...(typeof d.audio === 'string'
            ? {audio: {uri: root + d.audio, headers: auth}}
            : {}),
        })),
      };
    },
    async markDigestPlayed(digestId) {
      played.add(digestId);
    },

    getCalls: async () =>
      (await request<CallSummary[]>('GET', '/v1/calls')).map(withAudio),
    getCall: async callId =>
      withAudio(await request<CallDetail>('GET', `/v1/calls/${id(callId)}`)),
    submitCorrection: (callId, outcome: Outcome) =>
      request<RuleReceipt>('POST', `/v1/calls/${id(callId)}/correction`, {
        outcome,
      }),
    markGenuine: callId =>
      request<RuleReceipt>('POST', `/v1/calls/${id(callId)}/genuine`),
    blockCaller: callId =>
      request<RuleReceipt>('POST', `/v1/calls/${id(callId)}/block`),
    unblockCaller: callId =>
      request<void>('POST', `/v1/calls/${id(callId)}/unblock`),
    undoRule: ruleId => request<void>('DELETE', `/v1/rules/${id(ruleId)}`),
    deleteCall: callId => request<void>('DELETE', `/v1/calls/${id(callId)}`),
    // The server deletes for good, so there is nothing to bring back.
    restoreCall: () =>
      Promise.reject(new Error('a deleted call cannot be restored')),

    getRules: () => request<Rule[]>('GET', '/v1/rules'),
    setRuleActive: (ruleId, active) =>
      request<void>('PATCH', `/v1/rules/${id(ruleId)}`, {active}),
    deleteRule: ruleId => request<void>('DELETE', `/v1/rules/${id(ruleId)}`),
    restoreRule: () =>
      Promise.reject(new Error('a deleted rule cannot be restored')),

    getPeople: () => request<PeopleData>('GET', '/v1/people'),
    getAllPeople: () => request<Person[]>('GET', '/v1/people/all'),
    removePriority: personId =>
      request<void>('PATCH', `/v1/people/${id(personId)}`, {priority: false}),
    restorePriority: personId =>
      request<void>('PATCH', `/v1/people/${id(personId)}`, {priority: true}),
    setPersonGroup: (personId, group) =>
      request<void>('PATCH', `/v1/people/${id(personId)}`, {group}),
    blockPerson: personId =>
      request<void>('POST', `/v1/people/${id(personId)}/block`),
    // Sent in parts, so a large address book stays under the server's
    // limit on the size of one request.
    importContacts: async contacts => {
      const total: ImportResult = {added: 0, updated: 0, skipped: 0};
      for (let i = 0; i < contacts.length; i += IMPORT_BATCH) {
        const part = await request<ImportResult>('POST', '/v1/people/import', {
          contacts: contacts.slice(i, i + IMPORT_BATCH),
        });
        total.added += part.added;
        total.updated += part.updated;
        total.skipped += part.skipped;
      }
      return total;
    },

    getBlocked: () => request<BlockedNumber[]>('GET', '/v1/blocked'),
    unblockNumber: blockId =>
      request<void>('DELETE', `/v1/blocked/${id(blockId)}`),
    // The server forgets an unblocked number, so there is nothing to bring back.
    reblockNumber: () =>
      Promise.reject(new Error('an unblocked number cannot be blocked again')),

    startQuiet: until => request<void>('PUT', '/v1/quiet', {until}),
    endQuiet: () => request<void>('DELETE', '/v1/quiet'),

    getIncoming: () => request<PutThrough | null>('GET', '/v1/incoming'),
    answerIncoming: (callId, choice) =>
      request<void>('POST', `/v1/incoming/${id(callId)}`, {choice}),

    getSettings: async () =>
      readSettings(await request<Partial<Settings>>('GET', '/v1/settings')),
    async updateSettings(patch) {
      const {forwarding, plan, ...kept} = patch;
      localSettings = {
        ...localSettings,
        ...(forwarding ? {forwarding} : {}),
        ...(plan ? {plan} : {}),
      };
      return readSettings(
        Object.keys(kept).length > 0
          ? await request<Partial<Settings>>('PATCH', '/v1/settings', kept)
          : await request<Partial<Settings>>('GET', '/v1/settings'),
      );
    },
    async prepareExport() {
      exported = JSON.stringify(
        await request<unknown>('GET', '/v1/export'),
        null,
        2,
      );
    },
    deleteRecordings: () => request<void>('DELETE', '/v1/recordings'),
    // An app cannot dial the operator's code by itself: the user does.
    deactivateForwarding: async () => false,
    deleteAccount: () => request<void>('DELETE', '/v1/account'),

    // Speaking to Saathi: record, recognise, understand, read back, and
    // apply only on a yes. The server checks every proposed change.
    openVoiceSession: () =>
      createLiveVoiceSession({
        recorder: recorder(),
        backend: {
          transcribe,
          interpret: text =>
            request<VoiceReply>('POST', '/v1/voice/interpret', {text}),
          choose: (proposalId, optionId) =>
            request<VoiceReply>('POST', '/v1/voice/choose', {
              id: proposalId,
              optionId,
            }),
          confirm: async proposalId =>
            (
              await request<{said: string}>('POST', '/v1/voice/confirm', {
                id: proposalId,
              })
            ).said,
          speak: text =>
            play({
              uri: `${root}/v1/voice/speak?text=${id(text)}`,
              headers: auth,
            }),
        },
      }),

    getKnowledge: () => request<KnowledgeData>('GET', '/v1/knowledge'),
    deleteFact: factId => request<void>('DELETE', `/v1/facts/${id(factId)}`),
    restoreFact: () =>
      Promise.reject(new Error('a forgotten fact cannot be restored')),
    answerReminder: (reminderId, save) =>
      request<void>('PATCH', `/v1/reminders/${id(reminderId)}`, {
        action: save ? 'save' : 'dismiss',
      }),
    getReminders: () => request<Reminder[]>('GET', '/v1/reminders'),
    snoozeReminder: reminderId =>
      request<void>('PATCH', `/v1/reminders/${id(reminderId)}`, {
        action: 'later',
      }),
    completeReminder: reminderId =>
      request<void>('PATCH', `/v1/reminders/${id(reminderId)}`, {
        action: 'done',
      }),
    restoreReminder: reminderId =>
      request<void>('PATCH', `/v1/reminders/${id(reminderId)}`, {
        action: 'restore',
      }),
  };
}
