import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import React from 'react';
import {ApiProvider} from '../src/api/ApiProvider';
import {Scenario, createMockClient} from '../src/api/mock';
import {ApiClient} from '../src/api/types';
import {HomeActions, HomeScreen} from '../src/screens/home/HomeScreen';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {palettes} from '../src/theme/tokens';

function actions(): HomeActions {
  return {
    onTalk: jest.fn(),
    onRepairForwarding: jest.fn(),
    onRenew: jest.fn(),
    onDemoCall: jest.fn(),
    onFamilyDetails: jest.fn(),
    onHelpFamily: jest.fn(),
  };
}

function show(
  scenario: Scenario,
  opts: {client?: ApiClient; scheme?: 'light' | 'dark'; a?: HomeActions} = {},
) {
  const client = opts.client ?? createMockClient(scenario, 0);
  return render(
    <ThemeProvider scheme={opts.scheme ?? 'light'}>
      <ApiProvider client={client}>
        <HomeScreen actions={opts.a ?? actions()} />
      </ApiProvider>
    </ThemeProvider>,
  );
}

describe('HomeScreen', () => {
  it('shows a skeleton and a checking state line while loading', async () => {
    const good = createMockClient('healthy', 0);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => {
      release = resolve;
    });
    const client: ApiClient = {
      ...good,
      getHome: () => gate.then(() => good.getHome()),
    };
    await show('healthy', {client});
    expect(screen.getByTestId('skeleton')).toBeTruthy();
    expect(screen.getByText('Checking…')).toBeTruthy();
    release();
    expect(await screen.findByText('Answering your calls')).toBeTruthy();
    expect(screen.queryByTestId('skeleton')).toBeNull();
  });

  it('healthy: state line, digest text, duration and microphone (P-14)', async () => {
    await show('healthy');
    expect(await screen.findByText('Answering your calls')).toBeTruthy();
    expect(screen.getByText('1:00 pm')).toBeTruthy();
    expect(screen.getByText('Three calls.')).toBeTruthy();
    expect(screen.getByText('Rahul wants to meet at 7 pm.')).toBeTruthy();
    expect(screen.getByText('Two sales calls declined.')).toBeTruthy();
    expect(screen.getByText('0:27')).toBeTruthy();
    expect(screen.getByText('Hold to talk')).toBeTruthy();
    expect(screen.queryByText('Try the demo call')).toBeNull();
    expect(screen.queryByTestId('repair-card')).toBeNull();
  });

  it('healthy: playing a digest removes its unplayed accent edge', async () => {
    const client = createMockClient('healthy', 0);
    const spy = jest.spyOn(client, 'markDigestPlayed');
    await show('healthy', {client});
    const card = await screen.findByTestId('digest-d3');
    const edge = () =>
      JSON.stringify(screen.getByTestId('digest-d3').props.style);
    expect(JSON.stringify(card.props.style)).toContain('"borderLeftWidth":3');
    await fireEvent.press(screen.getByLabelText('Play, 0:27'));
    await waitFor(() => expect(edge()).not.toContain('borderLeftWidth'));
    expect(spy).toHaveBeenCalledWith('d3');
  });

  it('healthy: "Earlier today" discloses the previous two digests', async () => {
    await show('healthy');
    const row = await screen.findByText('Earlier today');
    expect(screen.queryByTestId('digest-d2')).toBeNull();
    await fireEvent.press(row);
    expect(screen.getByTestId('digest-d2')).toBeTruthy();
    expect(screen.getByTestId('digest-d1')).toBeTruthy();
  });

  it('first run: quiet empty line, same microphone, demo call (P-15)', async () => {
    const a = actions();
    await show('firstRun', {a});
    expect(await screen.findByText('Nothing yet today.')).toBeTruthy();
    expect(screen.getByText('I’ll tell you when someone calls.')).toBeTruthy();
    expect(screen.getByTestId('mic-button')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try the demo call'));
    expect(a.onDemoCall).toHaveBeenCalledTimes(1);
  });

  it('broken forwarding: repair card above the digest, one tap to fix (P-16)', async () => {
    const a = actions();
    await show('brokenForwarding', {a});
    expect(await screen.findByText('Not answering — tap to fix')).toBeTruthy();
    expect(
      screen.getByText('Your new SIM turned off call forwarding.'),
    ).toBeTruthy();
    expect(
      screen.getByText('Strangers are reaching you directly since 9:12 am.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Turn it back on'));
    await fireEvent.press(screen.getByTestId('state-line'));
    expect(a.onRepairForwarding).toHaveBeenCalledTimes(2);

    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('repair-card')).toBeLessThan(json.indexOf('digest-d3'));
    expect(json.indexOf('digest-d3')).toBeLessThan(json.indexOf('mic-button'));
    expect(json).not.toContain(palettes.light.danger);
  });

  it('payment lapse: says what still works and offers Renew (P-16)', async () => {
    const a = actions();
    await show('paymentLapsed', {a});
    expect(
      await screen.findByText('Not answering — payment needed'),
    ).toBeTruthy();
    expect(screen.getByText('Your plan ended on 3 March')).toBeTruthy();
    expect(
      screen.getByText('You can still talk to me and read old messages.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Renew'));
    expect(a.onRenew).toHaveBeenCalledTimes(1);
  });

  it('offline: strip under the state line, cached digest still readable (P-17)', async () => {
    await show('offline');
    expect(
      await screen.findByText('No connection — I’ll text you anything urgent'),
    ).toBeTruthy();
    expect(screen.getByText('Answering your calls')).toBeTruthy();
    expect(screen.getByText('Three calls.')).toBeTruthy();
  });

  it('outage: attention state line, voicemail strip, last-updated chip (P-17)', async () => {
    await show('outage');
    expect(await screen.findByText('Saathi is having trouble')).toBeTruthy();
    expect(
      screen.getByText(
        'Your calls are going to voicemail. I’ll tell you when I’m back.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('last updated 11:04 am')).toBeTruthy();
  });

  it('load error: plain cause and one retry that recovers', async () => {
    let fail = true;
    const good = createMockClient('healthy', 0);
    const client: ApiClient = {
      ...good,
      getHome: () => (fail ? Promise.reject(new Error('x')) : good.getHome()),
    };
    await show('healthy', {client});
    expect(await screen.findByText('I couldn’t load this.')).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByText('Try again'));
    expect(await screen.findByText('Answering your calls')).toBeTruthy();
  });

  it('dark theme: sunken player takes a hairline border', async () => {
    await show('healthy', {scheme: 'dark'});
    await screen.findByText('Three calls.');
    const player = screen.getByLabelText('Play, 0:27');
    expect(JSON.stringify(player.props.style)).toContain('"borderWidth":1');
  });

  it('offers a reminder heard in a call, saved only on an explicit yes (P-31)', async () => {
    const client = createMockClient('healthy', 0);
    const answer = jest.spyOn(client, 'answerReminder');
    await show('healthy', {client});
    expect(await screen.findByText('From Rahul’s call')).toBeTruthy();
    expect(screen.getByText('Call him back after 5 pm')).toBeTruthy();
    expect(screen.getByText('Today, 5:00 pm')).toBeTruthy();
    expect(answer).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Save'));
    expect(answer).toHaveBeenCalledWith('sr1', true);
    expect(screen.queryByText('Call him back after 5 pm')).toBeNull();
  });

  it('dismissing a suggested reminder saves nothing', async () => {
    const client = createMockClient('healthy', 0);
    const answer = jest.spyOn(client, 'answerReminder');
    await show('healthy', {client});
    await screen.findByText('From Rahul’s call');
    await fireEvent.press(screen.getByText('No'));
    expect(answer).toHaveBeenCalledWith('sr1', false);
  });
});

describe('HomeScreen without the server’s keys', () => {
  it('says the data is invented in demo mode', async () => {
    const client = createMockClient('healthy', 0);
    const getHome = client.getHome.bind(client);
    client.getHome = async () => ({...(await getHome()), demo: true});
    await show('healthy', {client});
    expect(await screen.findByText('Demo data')).toBeTruthy();
    expect(screen.getByText(/invented so you can look around/)).toBeTruthy();
    // No key is missing here, so that part is not shown.
    expect(screen.queryByText(/Key not set/)).toBeNull();
  });

  it('says which key is not set, and nothing when all are', async () => {
    const client = createMockClient('healthy', 0);
    const getHome = client.getHome.bind(client);
    client.getHome = async () => ({
      ...(await getHome()),
      keysNotSet: ['OPENAI_API_KEY', 'DEEPGRAM_API_KEY'],
    });
    const first = await show('healthy', {client});
    expect(
      await screen.findByText('Key not set: OPENAI_API_KEY, DEEPGRAM_API_KEY'),
    ).toBeTruthy();
    first.unmount();
    await show('healthy');
    await waitFor(() =>
      expect(screen.queryByTestId('keys-not-set')).toBeNull(),
    );
  });
});
