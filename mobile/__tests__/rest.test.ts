import {createMockClient} from '../src/api/mock';
import {
  createRestClient,
  restConfigFromEnv,
  restSettings,
} from '../src/api/rest';

type Call = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
};

/** A fetch that records what it was asked and answers from a table. */
function fakeFetch(routes: Record<string, {status?: number; json?: unknown}>) {
  const calls: Call[] = [];
  const impl = (async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    calls.push({
      url,
      method,
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: init?.body as string | undefined,
    });
    const route = routes[`${method} ${url}`] ?? {status: 404};
    const status = route.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => route.json,
    } as Response;
  }) as unknown as typeof fetch;
  return {impl, calls};
}

const base = 'http://192.168.1.3:3000';
const client = (routes: Parameters<typeof fakeFetch>[0]) => {
  const f = fakeFetch(routes);
  return {
    api: createRestClient({
      baseUrl: base + '/',
      token: 'app-secret',
      fallback: createMockClient('firstRun', 0),
      fetchImpl: f.impl,
    }),
    calls: f.calls,
  };
};

describe('REST client', () => {
  it('sends the app token and reads calls from the server', async () => {
    const {api, calls} = client({
      [`GET ${base}/v1/calls`]: {
        json: [
          {
            id: 'c1',
            at: '2026-11-29T10:00:00Z',
            outcome: 'message',
            durationSec: 31,
            flags: [],
          },
        ],
      },
    });
    const list = await api.getCalls();
    expect(list).toHaveLength(1);
    expect(list[0].outcome).toBe('message');
    expect(calls[0].url).toBe(`${base}/v1/calls`);
    expect(calls[0].headers.Authorization).toBe('Bearer app-secret');
  });

  it('remembers which digest was played for this run of the app', async () => {
    const digest = {
      id: 'today-c1',
      at: '2026-11-29T10:00:00Z',
      lines: ['One call.'],
      durationSec: 3,
      played: false,
    };
    const {api} = client({
      [`GET ${base}/v1/home`]: {
        json: {
          status: {kind: 'answering'},
          offline: false,
          digests: [digest],
          priorityNames: ['Amma'],
        },
      },
    });
    expect((await api.getHome()).digests[0].played).toBe(false);
    await api.markDigestPlayed('today-c1');
    const home = await api.getHome();
    expect(home.digests[0].played).toBe(true);
    expect(home.priorityNames).toEqual(['Amma']);
  });

  it('turns a correction into a rule and can undo it', async () => {
    const {api, calls} = client({
      [`POST ${base}/v1/calls/c1/correction`]: {
        json: {
          ruleId: 'r9',
          sentence: 'Rahul will ring your phone from now on',
        },
      },
      [`DELETE ${base}/v1/rules/r9`]: {status: 204},
    });
    const receipt = await api.submitCorrection('c1', 'put_through');
    expect(receipt).toEqual({
      ruleId: 'r9',
      sentence: 'Rahul will ring your phone from now on',
    });
    expect(JSON.parse(calls[0].body ?? '{}')).toEqual({outcome: 'put_through'});
    expect(calls[0].headers['Content-Type']).toBe('application/json');
    await expect(api.undoRule('r9')).resolves.toBeUndefined();
    expect(calls[1].method).toBe('DELETE');
  });

  it('pauses a rule with PATCH and escapes ids in the path', async () => {
    const {api, calls} = client({
      [`PATCH ${base}/v1/rules/block%3Ab1`]: {status: 204},
    });
    await api.setRuleActive('block:b1', false);
    expect(JSON.parse(calls[0].body ?? '{}')).toEqual({active: false});
  });

  it('rejects when the server says no, so the screen can show its error state', async () => {
    const {api} = client({[`GET ${base}/v1/calls`]: {status: 401}});
    await expect(api.getCalls()).rejects.toThrow('401');
    await expect(api.getRules()).rejects.toThrow('404');
  });

  it('cannot bring back what the server deleted for good', async () => {
    const {api} = client({});
    await expect(api.restoreCall('c1')).rejects.toThrow();
    await expect(api.restoreRule('r1')).rejects.toThrow();
  });

  it('leaves what the backend does not have yet to the fallback', async () => {
    const {api, calls} = client({});
    expect((await api.getTasks()).tasks).toEqual([]);
    expect((await api.getFamily()).state).toBe('none');
    expect(calls).toHaveLength(0);
  });

  it('reads people and changes them on the server', async () => {
    const {api, calls} = client({
      [`GET ${base}/v1/people`]: {
        json: {scope: 'priority', priority: [], groups: [], blockedCount: 2},
      },
      [`PATCH ${base}/v1/people/p1`]: {status: 204},
      [`POST ${base}/v1/people/p1/block`]: {status: 204},
      [`DELETE ${base}/v1/blocked/b1`]: {status: 204},
    });
    expect((await api.getPeople()).blockedCount).toBe(2);
    await api.removePriority('p1');
    await api.restorePriority('p1');
    await api.setPersonGroup('p1', 'work');
    await api.blockPerson('p1');
    await api.unblockNumber('b1');
    expect(calls.slice(1, 4).map(c => c.body)).toEqual([
      '{"priority":false}',
      '{"priority":true}',
      '{"group":"work"}',
    ]);
    await expect(api.reblockNumber('b1')).rejects.toThrow();
  });

  it('starts and ends Do Not Disturb on the server', async () => {
    const {api, calls} = client({
      [`PUT ${base}/v1/quiet`]: {status: 204},
      [`DELETE ${base}/v1/quiet`]: {status: 204},
    });
    await api.startQuiet('2026-11-29T14:00:00Z');
    await api.endQuiet();
    expect(calls[0].body).toBe('{"until":"2026-11-29T14:00:00Z"}');
    expect(calls[1].method).toBe('DELETE');
  });

  it('hands a recording to the player with the token, never as a bare link', async () => {
    const {api} = client({
      [`GET ${base}/v1/calls/c1`]: {
        json: {
          id: 'c1',
          at: '2026-11-29T10:00:00Z',
          outcome: 'message',
          durationSec: 31,
          flags: [],
          audio: '/v1/calls/c1/recording',
          callerLabel: 'Caller',
          userLanguage: 'English',
        },
      },
      [`GET ${base}/v1/calls`]: {
        json: [
          {
            id: 'c2',
            at: '2026-11-29T10:00:00Z',
            outcome: 'declined',
            durationSec: 4,
            flags: [],
          },
        ],
      },
    });
    expect((await api.getCall('c1')).audio).toEqual({
      uri: `${base}/v1/calls/c1/recording`,
      headers: {Authorization: 'Bearer app-secret'},
    });
    expect((await api.getCalls())[0].audio).toBeUndefined();
  });

  it('lays what the server keeps over the defaults, and saves changes there', async () => {
    const {api, calls} = client({
      [`GET ${base}/v1/settings`]: {
        json: {userName: 'Neevesh', language: 'hi', audioRetention: 7},
      },
      [`PATCH ${base}/v1/settings`]: {
        json: {userName: 'Neevesh', language: 'hi', audioRetention: 0},
      },
    });
    const first = await api.getSettings();
    expect(first.userName).toBe('Neevesh');
    expect(first.audioRetention).toBe(7);
    expect(first.voices.length).toBeGreaterThan(0);
    const next = await api.updateSettings({audioRetention: 0});
    expect(next.audioRetention).toBe(0);
    expect(calls[1].body).toBe('{"audioRetention":0}');
  });

  it('keeps a plan change for this run only: the server does not hold the plan', async () => {
    const {api, calls} = client({
      [`GET ${base}/v1/settings`]: {json: {userName: 'Rohan', language: 'en'}},
    });
    const before = await api.getSettings();
    const after = await api.updateSettings({
      plan: {...before.plan, pausedUntil: '2026-12-10T00:00:00Z'},
    });
    expect(after.plan.pausedUntil).toBe('2026-12-10T00:00:00Z');
    expect(calls.every(c => c.method === 'GET')).toBe(true);
  });

  it('shows the real forwarding number in settings', async () => {
    const f = fakeFetch({
      [`GET ${base}/v1/settings`]: {json: {userName: 'Rohan', language: 'en'}},
    });
    const api = createRestClient({
      baseUrl: base,
      token: 'app-secret',
      fallback: createMockClient('firstRun', 0),
      agentNumber: '02048565367',
      fetchImpl: f.impl,
    });
    expect((await api.getSettings()).forwarding.number).toBe('02048565367');
  });

  it('prepares an export the screen can hand to the share sheet', async () => {
    const {api} = client({
      [`GET ${base}/v1/export`]: {json: {calls: [], rules: []}},
    });
    expect(api.exportFile?.()).toBeNull();
    await api.prepareExport();
    expect(JSON.parse(api.exportFile?.() ?? '')).toEqual({
      calls: [],
      rules: [],
    });
  });

  it('knows whether setup was finished, and finishes it', async () => {
    const {api, calls} = client({
      [`GET ${base}/v1/setup`]: {json: {done: false}},
      [`PUT ${base}/v1/setup`]: {status: 204},
      [`PATCH ${base}/v1/settings`]: {status: 204},
    });
    expect(await api.needsSetup?.()).toBe(true);
    await api.onboarding.setName('Neevesh');
    await api.onboarding.setLanguage('hi');
    await api.onboarding.complete();
    expect(calls.slice(1).map(c => c.body)).toEqual([
      '{"userName":"Neevesh","spokenName":""}',
      '{"language":"hi"}',
      '{"done":true}',
    ]);
  });

  it('sends the number typed in setup to the server once the code is accepted', async () => {
    const {api, calls} = client({
      [`PUT ${base}/v1/account/number`]: {status: 204},
    });
    await api.onboarding.sendCode('+919876543210');
    expect(calls).toHaveLength(0);
    expect(await api.onboarding.verifyCode('000000')).toBe('wrong');
    expect(calls).toHaveLength(0);
    expect(await api.onboarding.verifyCode('123456')).toBe('ok');
    expect(calls[0].body).toBe('{"number":"+919876543210"}');
  });

  it('takes its settings from the page a browser was served, unless mobile/.env has them', () => {
    const page = {apiUrl: '/', apiToken: 'from-page', agentNumber: '020'};
    const none = {baseUrl: undefined, token: undefined, agentNumber: undefined};
    expect(restSettings(page, none)).toEqual({
      baseUrl: '/',
      token: 'from-page',
      agentNumber: '020',
    });
    expect(restConfigFromEnv(restSettings(page, none))?.baseUrl).toBe('/');
    expect(
      restSettings(page, {baseUrl: 'http://x', token: 't', agentNumber: '1'}),
    ).toEqual({baseUrl: 'http://x', token: 't', agentNumber: '1'});
    expect(restConfigFromEnv(restSettings(undefined, none))).toBeNull();
  });

  it('asks the server it was served from when the address is "/"', async () => {
    const f = fakeFetch({'GET /v1/calls': {json: []}});
    const api = createRestClient({
      baseUrl: '/',
      token: 't',
      fallback: createMockClient('firstRun', 0),
      fetchImpl: f.impl,
    });
    await api.getCalls();
    expect(f.calls[0].url).toBe('/v1/calls');
  });

  it('the greeting uses the name from the app, and names nobody without one', async () => {
    const {api} = client({});
    expect(api.onboarding.greeting('Neevesh').text).toContain(
      'I’m Neevesh’s AI assistant',
    );
    const unnamed = api.onboarding.greeting('');
    expect(unnamed.text).toContain('this is an AI assistant answering');
    expect(unnamed.text).not.toContain('Rohan');
    expect(unnamed.audio).toMatchObject({
      headers: {Authorization: 'Bearer app-secret'},
    });
  });

  it('the name preview is the agent really saying the name, and a voice can be sampled', async () => {
    const {api, calls} = client({[`PATCH ${base}/v1/settings`]: {status: 204}});
    expect(api.onboarding.namePreview('Nee-vaysh')).toEqual({
      uri: `${base}/v1/voice/speak?text=${encodeURIComponent('Hello, I’m Nee-vaysh’s AI assistant.')}`,
      headers: {Authorization: 'Bearer app-secret'},
    });
    const sample = api.onboarding.namePreview(undefined, 'hi-vikram');
    expect(sample).toMatchObject({uri: expect.stringMatching(/&voice=man$/)});
    await api.onboarding.setName('Neevesh', 'Nee-vaysh');
    expect(calls[0].body).toBe(
      '{"userName":"Neevesh","spokenName":"Nee-vaysh"}',
    );
  });

  it('says a call is being put through, and passes the answer on', async () => {
    const {api, calls} = client({
      [`GET ${base}/v1/incoming`]: {json: {id: 'c9', name: 'Amma'}},
      [`POST ${base}/v1/incoming/c9`]: {status: 204},
    });
    expect((await api.getIncoming())?.name).toBe('Amma');
    await api.answerIncoming('c9', 'message');
    expect(calls[1].body).toBe('{"choice":"message"}');
  });

  it('cannot switch forwarding off by itself, and says so', async () => {
    const {api, calls} = client({
      [`DELETE ${base}/v1/account`]: {status: 204},
      [`DELETE ${base}/v1/recordings`]: {status: 204},
    });
    expect(await api.deactivateForwarding('busy')).toBe(false);
    await api.deleteRecordings();
    await api.deleteAccount();
    expect(calls.map(c => c.url)).toEqual([
      `${base}/v1/recordings`,
      `${base}/v1/account`,
    ]);
  });

  it('reads what Saathi knows and reminders from the server', async () => {
    const {api, calls} = client({
      [`GET ${base}/v1/knowledge`]: {json: {facts: [], suggestions: []}},
      [`GET ${base}/v1/reminders`]: {json: []},
      [`DELETE ${base}/v1/facts/f1`]: {status: 204},
      [`PATCH ${base}/v1/reminders/r1`]: {status: 204},
    });
    expect((await api.getKnowledge()).facts).toEqual([]);
    expect(await api.getReminders()).toEqual([]);
    await api.deleteFact('f1');
    await api.answerReminder('r1', true);
    await api.answerReminder('r1', false);
    await api.snoozeReminder('r1');
    await api.completeReminder('r1');
    await api.restoreReminder('r1');
    expect(calls.slice(3).map(c => c.body)).toEqual([
      '{"action":"save"}',
      '{"action":"dismiss"}',
      '{"action":"later"}',
      '{"action":"done"}',
      '{"action":"restore"}',
    ]);
  });

  it('hands the spoken digest to the player with the token', async () => {
    const {api} = client({
      [`GET ${base}/v1/home`]: {
        json: {
          status: {kind: 'answering'},
          offline: false,
          priorityNames: [],
          digests: [
            {
              id: 'd1',
              at: '2026-11-29T10:00:00Z',
              lines: ['One call.'],
              durationSec: 3,
              played: false,
              audio: '/v1/digest/audio',
            },
          ],
        },
      },
    });
    expect((await api.getHome()).digests[0].audio).toEqual({
      uri: `${base}/v1/digest/audio`,
      headers: {Authorization: 'Bearer app-secret'},
    });
  });

  it('a typed sentence is understood, read back, and applied only on a yes', async () => {
    const f = fakeFetch({
      [`POST ${base}/v1/voice/interpret`]: {
        json: {kind: 'confirm', id: 'p1', readBack: ['Amma will always ring.']},
      },
      [`POST ${base}/v1/voice/confirm`]: {json: {said: 'Done.'}},
    });
    const spoken: string[] = [];
    const api = createRestClient({
      baseUrl: base,
      token: 'app-secret',
      fallback: createMockClient('firstRun', 0),
      fetchImpl: f.impl,
      recorder: () => ({
        start: async () => false,
        stop: async () => null,
        cancel: () => {},
      }),
      play: source => {
        spoken.push(source.uri);
        return () => {};
      },
    });
    const session = api.openVoiceSession('home');
    const phases: string[] = [];
    session.subscribe(s => phases.push(s.phase));
    session.sendText('always put Amma through');
    await new Promise(resolve => setTimeout(resolve, 0));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(phases).toContain('confirming');
    expect(f.calls.map(c => c.url)).toEqual([`${base}/v1/voice/interpret`]);
    expect(spoken[0]).toBe(
      `${base}/v1/voice/speak?text=Amma%20will%20always%20ring.`,
    );
    session.confirm(true);
    await new Promise(resolve => setTimeout(resolve, 0));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(f.calls[1].body).toBe('{"id":"p1"}');
    expect(phases).toContain('speaking');
    session.close();
  });
});

describe('restConfigFromEnv', () => {
  it('is null unless both settings are present', () => {
    expect(restConfigFromEnv({})).toBeNull();
    expect(restConfigFromEnv({baseUrl: base, token: ''})).toBeNull();
    expect(restConfigFromEnv({baseUrl: '', token: 't'})).toBeNull();
    expect(restConfigFromEnv({baseUrl: base, token: 't'})).toEqual({
      baseUrl: base,
      token: 't',
    });
  });
});
