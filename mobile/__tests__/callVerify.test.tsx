import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import React from 'react';
import {createMockClient} from '../src/api/mock';
import {CallVerifyApi} from '../src/api/types';
import {CallVerifyStep} from '../src/screens/onboarding/CallVerifyStep';
import {renderScreen} from '../test-utils/render';

type Status = Awaited<ReturnType<CallVerifyApi['status']>>;

function fake(statuses: Status[], start: 'ok' | 'offline' = 'ok') {
  const verify: CallVerifyApi = {
    start: jest.fn(async () => {
      if (start === 'offline') {
        throw new Error('offline');
      }
      return {dial: '+912048565367'};
    }),
    status: jest.fn(
      async () =>
        statuses.shift() ?? ({state: 'waiting', number: ''} as Status),
    ),
    confirm: jest.fn(async () => {}),
  };
  return verify;
}

async function show(verify: CallVerifyApi) {
  const onVerified = jest.fn();
  const dial = jest.fn(async () => true);
  await renderScreen(
    <CallVerifyStep
      verify={verify}
      onBack={jest.fn()}
      onVerified={onVerified}
      everyMs={5}
      dial={dial}
    />,
    createMockClient('firstRun', 0),
  );
  return {onVerified, dial};
}

describe('CallVerifyStep', () => {
  it('dials the CallSaathi number, shows the number it heard, and saves it on yes', async () => {
    const verify = fake([
      {state: 'waiting', number: ''},
      {state: 'heard', number: '+919876543210'},
    ]);
    const {onVerified, dial} = await show(verify);
    // Nothing to type: no number field anywhere.
    expect(screen.queryByTestId('number-input')).toBeNull();
    await fireEvent.press(screen.getByTestId('verify-call'));
    expect(await screen.findByTestId('step-verify-waiting')).toBeTruthy();
    expect(dial).toHaveBeenCalledWith('+912048565367');
    expect(screen.getByText(/dial 02048565367 yourself/)).toBeTruthy();

    expect(await screen.findByText('+91 98765 43210')).toBeTruthy();
    expect(verify.confirm).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('verify-yes'));
    await waitFor(() =>
      expect(onVerified).toHaveBeenCalledWith('+919876543210'),
    );
    expect(verify.confirm).toHaveBeenCalledTimes(1);
  });

  it('starts over when the number heard is not the user’s', async () => {
    const verify = fake([{state: 'heard', number: '+919000022222'}]);
    const {onVerified, dial} = await show(verify);
    await fireEvent.press(screen.getByTestId('verify-call'));
    await fireEvent.press(await screen.findByTestId('verify-no'));
    expect(await screen.findByTestId('step-verify-waiting')).toBeTruthy();
    expect(verify.start).toHaveBeenCalledTimes(2);
    expect(dial).toHaveBeenCalledTimes(2);
    expect(verify.confirm).not.toHaveBeenCalled();
    expect(onVerified).not.toHaveBeenCalled();
  });

  it.each([
    ['hidden', /couldn’t see your number/],
    ['expired', /didn’t get a call/],
  ] as const)(
    'says what went wrong when the call is %s',
    async (state, text) => {
      const verify = fake([{state, number: ''}]);
      await show(verify);
      await fireEvent.press(screen.getByTestId('verify-call'));
      expect(await screen.findByText(text)).toBeTruthy();
      expect(screen.getByText('Call again')).toBeTruthy();
    },
  );

  it('says so when the server cannot be reached', async () => {
    const {dial} = await show(fake([], 'offline'));
    await fireEvent.press(screen.getByTestId('verify-call'));
    expect(await screen.findByText(/couldn’t reach the server/)).toBeTruthy();
    expect(dial).not.toHaveBeenCalled();
  });
});
