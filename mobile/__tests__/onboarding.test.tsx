import {act, fireEvent, screen, waitFor} from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import React from 'react';
import {Sim} from '../src/api/types';
import {localDigits} from '../src/screens/onboarding/VerifyStep';
import {createMockClient} from '../src/api/mock';
import {createMockOnboarding} from '../src/api/mockOnboarding';
import {ApiClient, OnboardingApi} from '../src/api/types';
import {
  canSkip,
  canGoBack,
  permissionOf,
  stepsFor,
} from '../src/screens/onboarding/flow';
import {OnboardingStep} from '../src/api/types';
import {OnboardingFlow} from '../src/screens/onboarding/OnboardingFlow';
import {PromiseStep} from '../src/screens/onboarding/PromiseStep';
import {
  ConsentStep,
  LanguageStep,
  PermissionStep,
  SimStep,
} from '../src/screens/onboarding/SetupSteps';
import {
  ForwardingState,
  ForwardingStep,
  idleForwarding,
} from '../src/screens/onboarding/ForwardingStep';
import {NameStep, TestCallStep} from '../src/screens/onboarding/FinishSteps';
import {VerifyStep} from '../src/screens/onboarding/VerifyStep';
import {palettes} from '../src/theme/tokens';
import {renderScreen} from '../test-utils/render';

const client = (onboarding?: Partial<OnboardingApi>): ApiClient => {
  const base = createMockClient('onboarding', 0);
  return {...base, onboarding: {...base.onboarding, ...onboarding}};
};
const disabled = (testID: string) =>
  screen.getByTestId(testID).props.accessibilityState.disabled;

describe('setup order', () => {
  it('runs promise to done, with the SIM picker only on dual-SIM phones', () => {
    expect(stepsFor(1)).toEqual([
      'promise',
      'verify',
      'language',
      'consent',
      'perm_microphone',
      'perm_screening',
      'perm_contacts',
      'perm_notifications',
      'forwarding',
      'test',
      'teach',
      'name',
      'demo',
      'done',
    ]);
    expect(stepsFor(2)).toContain('sim');
    expect(stepsFor(2).indexOf('sim')).toBe(
      stepsFor(2).indexOf('forwarding') - 1,
    );
  });

  it('always puts the test call between forwarding and the rules', () => {
    for (const n of [1, 2]) {
      const steps = stepsFor(n);
      expect(steps.indexOf('test')).toBe(steps.indexOf('forwarding') + 1);
      expect(steps.indexOf('teach')).toBe(steps.indexOf('test') + 1);
    }
  });

  it('maps permission steps and blocks back where it makes no sense', () => {
    expect(permissionOf('perm_screening')).toBe('screening');
    expect(permissionOf('forwarding')).toBeNull();
    expect(canGoBack('promise')).toBe(false);
    expect(canGoBack('test')).toBe(false);
    expect(canGoBack('consent')).toBe(true);
  });
});

describe('PromiseStep (P-01)', () => {
  it('states the promise and the price before anything is asked', async () => {
    const onNext = jest.fn();
    await renderScreen(<PromiseStep onNext={onNext} />, client());
    expect(screen.getByText(/Saathi answers your phone/)).toBeTruthy();
    expect(
      screen.getByText('Free for 30 days, then ₹299 a month'),
    ).toBeTruthy();
    expect(screen.queryByText(/skip|sign in/i)).toBeNull();
    await fireEvent.press(screen.getByText('Get started'));
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe('VerifyStep (P-02)', () => {
  const show = async (c = client()) => {
    const onVerified = jest.fn();
    await renderScreen(
      <VerifyStep onBack={jest.fn()} onVerified={onVerified} />,
      c,
    );
    return {onVerified};
  };
  const toCode = async () => {
    await fireEvent.changeText(
      screen.getByTestId('number-input'),
      '9876543210',
    );
    await fireEvent.press(screen.getByTestId('send-code'));
  };
  const boxStyle = (i: number) =>
    JSON.stringify(screen.getByTestId(`code-box-${i}`).props.style);

  it('number: Send code is disabled until ten digits are entered', async () => {
    await show();
    expect(disabled('send-code')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('number-input'), '98765');
    expect(disabled('send-code')).toBe(true);
    await fireEvent.changeText(
      screen.getByTestId('number-input'),
      '98765 43210',
    );
    expect(disabled('send-code')).toBe(false);
  });

  it('code: the accent border marks the next empty box', async () => {
    await show();
    await toCode();
    expect(screen.getByText(/Sent to \+91 98765 43210/)).toBeTruthy();
    expect(screen.getByText('Resend in 0:30')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('code-input'), '1234');
    expect(boxStyle(4)).toContain(palettes.light.accent);
    expect(boxStyle(3)).not.toContain(palettes.light.accent);
    expect(boxStyle(5)).not.toContain(palettes.light.accent);
  });

  it('a correct code verifies the number', async () => {
    const {onVerified} = await show();
    await toCode();
    await fireEvent.changeText(screen.getByTestId('code-input'), '123456');
    await waitFor(() =>
      expect(onVerified).toHaveBeenCalledWith('+919876543210'),
    );
  });

  it('wrong code: digits stay, boxes turn danger, with one plain line', async () => {
    const {onVerified} = await show();
    await toCode();
    await fireEvent.changeText(screen.getByTestId('code-input'), '000000');
    expect(
      await screen.findByText('That code didn’t work. Try again.'),
    ).toBeTruthy();
    expect(boxStyle(0)).toContain(palettes.light.danger);
    expect(screen.getByText(/^Resend in/)).toBeTruthy();
    expect(onVerified).not.toHaveBeenCalled();
  });

  it('expired code: attention not danger, and Resend is always available', async () => {
    await show();
    await toCode();
    await fireEvent.changeText(screen.getByTestId('code-input'), '999999');
    expect(await screen.findByText('This code has expired.')).toBeTruthy();
    expect(screen.queryByText(/^Resend in/)).toBeNull();
    expect(boxStyle(0)).not.toContain(palettes.light.danger);
    expect(boxStyle(0)).not.toContain(palettes.light.accent);
    await fireEvent.press(screen.getByTestId('resend-code'));
    expect(screen.getByText('Resend in 0:30')).toBeTruthy();
    expect(screen.queryByText('This code has expired.')).toBeNull();
  });

  it('"change" goes back to the number', async () => {
    await show();
    await toCode();
    await fireEvent.press(screen.getByText('change'));
    expect(screen.getByTestId('number-input')).toBeTruthy();
  });
});

describe('LanguageStep (P-03)', () => {
  it('shows the three languages in their own scripts and needs a choice', async () => {
    const onNext = jest.fn();
    await renderScreen(<LanguageStep onNext={onNext} />, client());
    for (const name of ['हिन्दी', 'Hinglish', 'English']) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    expect(disabled('language-next')).toBe(true);
    expect(screen.queryByText('தமிழ்')).toBeNull();
    expect(screen.queryByText('বাংলা')).toBeNull();
    await fireEvent.press(screen.getByTestId('lang-hi'));
    await fireEvent.press(screen.getByTestId('language-next'));
    expect(onNext).toHaveBeenCalledWith('hi');
  });
});

describe('ConsentStep (P-04)', () => {
  it('itemises the data, defaults product improvement to off, and needs the age box', async () => {
    const onNext = jest.fn();
    await renderScreen(
      <ConsentStep onBack={jest.fn()} onNext={onNext} />,
      client(),
    );
    expect(screen.getByText('Call recordings')).toBeTruthy();
    expect(screen.getByText('kept 180 days')).toBeTruthy();
    expect(
      screen.getByText(
        'No one at CallSaathi hears your calls without your say.',
      ),
    ).toBeTruthy();
    expect(screen.getByTestId('consent-improve').props.value).toBe(false);
    expect(screen.getByTestId('consent-contacts').props.value).toBe(true);
    expect(screen.queryByText(/accept all/i)).toBeNull();
    expect(disabled('consent-agree')).toBe(true);
    await fireEvent(
      screen.getByTestId('consent-calendar'),
      'valueChange',
      true,
    );
    await fireEvent.press(screen.getByTestId('consent-adult'));
    await fireEvent.press(screen.getByTestId('consent-agree'));
    expect(onNext).toHaveBeenCalledWith({
      contacts: true,
      calendar: true,
      family: false,
      improve: false,
    });
  });
});

describe('PermissionStep (P-05, P-06)', () => {
  it('explains before asking, and grants', async () => {
    const onNext = jest.fn();
    const request = jest.fn(() => Promise.resolve(true));
    await renderScreen(
      <PermissionStep kind="screening" onBack={jest.fn()} onNext={onNext} />,
      client({requestPermission: request}),
    );
    expect(screen.getByText('Step 2 of 4')).toBeTruthy();
    expect(screen.getByText('Let Saathi answer calls')).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('perm-allow'));
    expect(request).toHaveBeenCalledWith('screening');
    await waitFor(() => expect(onNext).toHaveBeenCalledWith(true, undefined));
  });

  it('"Not now" names exactly what stops, and setup carries on', async () => {
    const onNext = jest.fn();
    await renderScreen(
      <PermissionStep kind="screening" onBack={jest.fn()} onNext={onNext} />,
      client(),
    );
    await fireEvent.press(screen.getByTestId('perm-not-now'));
    expect(screen.getByText('Without this…')).toBeTruthy();
    expect(screen.getByText('Screen unknown mode won’t work')).toBeTruthy();
    expect(screen.getByText('Do Not Disturb won’t work')).toBeTruthy();
    expect(screen.getByText('I can still answer calls you miss')).toBeTruthy();
    expect(screen.getByText('Let me allow it')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('denied-continue'));
    expect(onNext).toHaveBeenCalledWith(false);
  });

  it('a system-level denial also leads to the consequence screen', async () => {
    await renderScreen(
      <PermissionStep
        kind="microphone"
        onBack={jest.fn()}
        onNext={jest.fn()}
      />,
      client({requestPermission: () => Promise.resolve(false)}),
    );
    await fireEvent.press(screen.getByTestId('perm-allow'));
    expect(await screen.findByText('You’ll have to type to me')).toBeTruthy();
  });

  it('contacts: three scopes, important people first and preselected', async () => {
    const onNext = jest.fn();
    await renderScreen(
      <PermissionStep kind="contacts" onBack={jest.fn()} onNext={onNext} />,
      client(),
    );
    expect(
      screen.getByTestId('scope-priority').props.accessibilityState.selected,
    ).toBe(true);
    await fireEvent.press(screen.getByTestId('scope-all'));
    await fireEvent.press(screen.getByTestId('perm-allow'));
    await waitFor(() => expect(onNext).toHaveBeenCalledWith(true, 'all'));
  });
});

describe('SimStep (P-07)', () => {
  it('badges the SIM that is not chosen as not protected', async () => {
    const onNext = jest.fn();
    // The screen itself still works, for when a phone's SIMs can be read.
    const sims: Sim[] = [
      {slot: 1, operator: 'Jio', last4: '4471'},
      {slot: 2, operator: 'Airtel', last4: '8832'},
    ];
    await renderScreen(
      <SimStep sims={sims} onBack={jest.fn()} onNext={onNext} />,
      client(),
    );
    expect(screen.getByText('SIM 1 · Jio · •••• 4471')).toBeTruthy();
    expect(screen.queryByText('not protected')).toBeNull();
    await fireEvent.press(screen.getByTestId('sim-2'));
    expect(screen.getAllByText('not protected')).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('sim-next'));
    expect(onNext).toHaveBeenCalledWith(sims[1]);
  });
});

describe('ForwardingStep (P-08)', () => {
  function Harness({
    api,
    operator = 'Jio',
    onTest = jest.fn(),
  }: {
    api: ApiClient;
    operator?: 'Jio' | 'BSNL';
    onTest?: () => void;
  }) {
    const [state, setState] = React.useState<ForwardingState>(idleForwarding);
    return (
      <ForwardingStep
        operator={operator}
        onOperator={jest.fn()}
        state={state}
        onState={setState}
        onBack={jest.fn()}
        onTest={onTest}
      />
    );
  }

  it('turns on all three conditions, then offers the test', async () => {
    const onTest = jest.fn();
    const c = client();
    await renderScreen(<Harness api={c} onTest={onTest} />, c);
    expect(screen.getByText('Switch off Wi-Fi calling first.')).toBeTruthy();
    expect(screen.getByText('Open phone settings ›')).toBeTruthy();
    expect(screen.queryByText(/Show me how/)).toBeNull();
    expect(screen.queryByTestId('fwd-test')).toBeNull();
    await fireEvent.press(screen.getByTestId('fwd-turn-on'));
    expect(await screen.findByTestId('fwd-test')).toBeTruthy();
    expect(screen.getAllByText('done')).toHaveLength(3);
    await fireEvent.press(screen.getByTestId('fwd-test'));
    expect(onTest).toHaveBeenCalledTimes(1);
  });

  it('a refused code fails only its own row; retry redoes only what is left', async () => {
    const onboarding = createMockOnboarding({delayMs: 0});
    const activate = jest.spyOn(onboarding, 'activateForwarding');
    const c = {...createMockClient('onboarding', 0), onboarding};
    await renderScreen(<Harness api={c} operator="BSNL" />, c);
    await fireEvent.press(screen.getByTestId('fwd-turn-on'));
    expect(
      await screen.findByText('BSNL didn’t accept the code.'),
    ).toBeTruthy();
    expect(screen.getAllByText('done')).toHaveLength(1);
    expect(screen.getByText('failed')).toBeTruthy();
    expect(screen.queryByTestId('fwd-test')).toBeNull();
    activate.mockClear();
    await fireEvent.press(screen.getByTestId('fwd-retry-no_answer'));
    expect(await screen.findByTestId('fwd-test')).toBeTruthy();
    expect(activate.mock.calls.map(call => call[0])).toEqual([
      'no_answer',
      'unreachable',
    ]);
  });

  it('"Set it by hand" gives the exact code with a copy button', async () => {
    const c = client();
    await renderScreen(<Harness api={c} operator="BSNL" />, c);
    await fireEvent.press(screen.getByTestId('fwd-turn-on'));
    await fireEvent.press(await screen.findByTestId('fwd-hand-no_answer'));
    expect(screen.getByText('**61*+912048565367**30#')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('manual-copy'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
      '**61*+912048565367**30#',
    );
    await fireEvent.press(screen.getByTestId('manual-done'));
    expect(screen.getAllByText('done')).toHaveLength(2);
  });
});

describe('TestCallStep (P-09)', () => {
  it('has no button at all while calling, then proves forwarding works', async () => {
    let finish: (v: 'success') => void = () => {};
    const onPassed = jest.fn();
    await renderScreen(
      <TestCallStep operator="Jio" onPassed={onPassed} onByHand={jest.fn()} />,
      client({
        placeTestCall: () => new Promise(resolve => (finish = resolve)),
      }),
    );
    expect(screen.getByText('Calling you now')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    await act(async () => finish('success'));
    expect(await screen.findByText('Forwarding is working')).toBeTruthy();
    expect(screen.queryByText(/skip/i)).toBeNull();
    await fireEvent.press(screen.getByTestId('test-teach'));
    expect(onPassed).toHaveBeenCalledTimes(1);
  });

  it('a failed call names the condition and can only retry or fix, never skip', async () => {
    const onPassed = jest.fn();
    const onByHand = jest.fn();
    const onboarding = createMockOnboarding({delayMs: 0});
    const c = {...createMockClient('onboarding', 0), onboarding};
    await renderScreen(
      <TestCallStep operator="Vi" onPassed={onPassed} onByHand={onByHand} />,
      c,
    );
    expect(await screen.findByText('That didn’t reach me')).toBeTruthy();
    expect(
      screen.getByText(
        'Your phone rang, but the call didn’t forward when you declined it.',
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId('test-teach')).toBeNull();
    await fireEvent.press(screen.getByText('Set it by hand'));
    expect(onByHand).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('test-retry'));
    expect(await screen.findByText('Forwarding is working')).toBeTruthy();
    expect(onPassed).not.toHaveBeenCalled();
  });
});

describe('OnboardingFlow, end to end', () => {
  it('walks from the promise to "You’re set up"', async () => {
    const onDone = jest.fn();
    const c = client();
    const complete = jest.spyOn(c.onboarding, 'complete');
    await renderScreen(<OnboardingFlow onDone={onDone} />, c);

    await fireEvent.press(await screen.findByTestId('promise-start'));
    await fireEvent.changeText(
      screen.getByTestId('number-input'),
      '9876543210',
    );
    await fireEvent.press(screen.getByTestId('send-code'));
    await fireEvent.changeText(screen.getByTestId('code-input'), '123456');

    await fireEvent.press(await screen.findByTestId('lang-en'));
    await fireEvent.press(screen.getByTestId('language-next'));

    await fireEvent.press(screen.getByTestId('consent-adult'));
    await fireEvent.press(screen.getByTestId('consent-agree'));

    for (const title of [
      'Let me hear you',
      'Let Saathi answer calls',
      'Let me see who’s calling',
      'Let me reach you',
    ]) {
      expect(await screen.findByText(title)).toBeTruthy();
      await fireEvent.press(screen.getByTestId('perm-allow'));
    }

    // No "Which number should I protect?": the number came from the
    // verify step, and the app cannot read the phone's SIMs.
    expect(screen.queryByTestId('step-sim')).toBeNull();

    await fireEvent.press(screen.getByTestId('fwd-turn-on'));
    await fireEvent.press(await screen.findByTestId('fwd-test'));
    await fireEvent.press(await screen.findByTestId('test-teach'));

    expect(await screen.findByText('Which one is your manager?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('option-o1'));
    expect(await screen.findByText('I heard')).toBeTruthy();
    expect(screen.getByText('Amma always rings your phone')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-yes'));

    await fireEvent.changeText(
      await screen.findByTestId('name-input'),
      'Rohan',
    );
    await fireEvent.press(screen.getByTestId('name-next'));
    expect(screen.getByText('Did I say your name right?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('name-right'));

    expect(
      screen.getByText(
        '“Hello, I’m Rohan’s AI assistant on a recorded line. May I know what this is about?”',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId('demo-good'));

    expect(screen.getByText('You’re set up')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('done-home'));
    expect(complete).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('a returning user lands on the next incomplete step with a recap', async () => {
    const c = createMockClient('onboardingResume', 0);
    await renderScreen(<OnboardingFlow onDone={jest.fn()} />, c);
    expect(
      await screen.findByText('You stopped at call forwarding. Carry on?'),
    ).toBeTruthy();
    expect(screen.getByText('Turning on call forwarding')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('resume-strip'));
    expect(screen.queryByTestId('resume-strip')).toBeNull();
  });

  it('steps that wait on something can be skipped, all the way to the end', async () => {
    const onboarding = createMockOnboarding({
      delayMs: 0,
      resumeAt: 'forwarding',
      sims: [{slot: 1, operator: 'Airtel', last4: '1234'}],
    });
    // The test call never arrives: there is no second phone.
    onboarding.placeTestCall = () => new Promise(() => {});
    const c = {...createMockClient('onboarding', 0), onboarding};
    await renderScreen(<OnboardingFlow onDone={jest.fn()} />, c);
    expect(await screen.findByText('Turning on call forwarding')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('step-skip'));
    expect(await screen.findByTestId('step-test-calling')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('step-skip'));
    // The scripted voice session moves on by itself, so the rules step may
    // already be at its read-back or a choice: any of its frames will do.
    expect(await screen.findByTestId(/^step-teach/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('step-skip'));
    expect(await screen.findByTestId(/^step-name/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('step-skip'));
    expect(await screen.findByTestId('step-demo')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('step-skip'));
    expect(await screen.findByText('You’re set up')).toBeTruthy();
    expect(screen.queryByTestId('step-skip')).toBeNull();
  });

  it('the steps that must be done have no Skip', () => {
    for (const step of ['promise', 'verify', 'language', 'consent', 'done']) {
      expect(canSkip(step as OnboardingStep)).toBe(false);
    }
    expect(canSkip('test')).toBe(true);
    expect(canSkip('teach')).toBe(true);
  });

  it('skips the SIM picker on a single-SIM phone', async () => {
    const onboarding = createMockOnboarding({
      delayMs: 0,
      resumeAt: 'perm_notifications',
      sims: [{slot: 1, operator: 'Airtel', last4: '1234'}],
    });
    const c = {...createMockClient('onboarding', 0), onboarding};
    await renderScreen(<OnboardingFlow onDone={jest.fn()} />, c);
    await fireEvent.press(await screen.findByTestId('perm-allow'));
    expect(await screen.findByText('Turning on call forwarding')).toBeTruthy();
    expect(screen.getByText(/On Airtel/)).toBeTruthy();
  });
});

describe('the number field', () => {
  it('keeps the ten digits however the number is typed or filled in', () => {
    expect(localDigits('+91 98765 43210')).toBe('9876543210');
    expect(localDigits('09876543210')).toBe('9876543210');
    expect(localDigits('98765-43210')).toBe('9876543210');
    expect(localDigits('919876')).toBe('919876');
    expect(localDigits('98765432109999')).toBe('9876543210');
  });
});

describe('NameStep (P-12): "Did I say your name right?"', () => {
  const player = (
    jest.requireMock('expo-audio') as {
      __mockPlayer: {replace: jest.Mock; play: jest.Mock};
    }
  ).__mockPlayer;

  it('says the name on arriving, and says the new spelling after "Spell it for me"', async () => {
    const c = client();
    const setName = jest.fn(async () => {});
    c.onboarding = {
      ...c.onboarding,
      setName,
      namePreview: (text?: string) => `spoken:${text}`,
    };
    player.replace.mockClear();
    player.play.mockClear();
    const onNext = jest.fn();
    await renderScreen(<NameStep onBack={jest.fn()} onNext={onNext} />, c);
    await fireEvent.changeText(screen.getByTestId('name-input'), 'Neevesh');
    await fireEvent.press(screen.getByTestId('name-next'));

    expect(await screen.findByText('Did I say your name right?')).toBeTruthy();
    expect(setName).toHaveBeenCalledWith('Neevesh');
    // It has said the name without being asked to.
    expect(player.replace).toHaveBeenLastCalledWith('spoken:Neevesh');
    expect(player.play).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('name-spell'));
    const input = screen.getByTestId('name-spell-input');
    await fireEvent.changeText(input, 'Nee-vaysh');
    await fireEvent(input, 'submitEditing');
    // The name is kept as typed; only how it is said changes, and it is
    // the new wording that is played.
    expect(setName).toHaveBeenLastCalledWith('Neevesh', 'Nee-vaysh');
    expect(player.replace).toHaveBeenLastCalledWith('spoken:Nee-vaysh');
    expect(player.play).toHaveBeenCalledTimes(2);

    await fireEvent.press(screen.getByTestId('name-right'));
    expect(onNext).toHaveBeenCalledWith('Neevesh');
  });
});
