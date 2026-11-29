import React, {useCallback, useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useApi} from '../../api/ApiProvider';
import {OnboardingStep, Operator, Sim} from '../../api/types';
import {Icon} from '../../components/Icon';
import {Text} from '../../components/Text';
import {strings} from '../../strings';
import {useTheme} from '../../theme/ThemeProvider';
import {
  DemoStep,
  DoneStep,
  NameStep,
  TeachStep,
  TestCallStep,
} from './FinishSteps';
import {canGoBack, permissionOf, stepsFor} from './flow';
import {
  ForwardingState,
  ForwardingStep,
  idleForwarding,
} from './ForwardingStep';
import {GuidedForwardingStep} from './GuidedForwardingStep';
import {PromiseStep} from './PromiseStep';
import {ConsentStep, LanguageStep, PermissionStep, SimStep} from './SetupSteps';
import {StepBanner} from './StepLayout';
import {CallVerifyStep} from './CallVerifyStep';
import {VerifyStep} from './VerifyStep';

type Props = {
  /** Setup finished: show the app. */
  onDone: () => void;
};

/**
 * Setup from the promise to "You're set up" (P-01 to P-13). Progress is
 * saved at every step, so a user who leaves lands back on the next
 * incomplete step with a one-line recap (US-ONB-12).
 */
export function OnboardingFlow({onDone}: Props) {
  const {colors, metrics} = useTheme();
  const api = useApi();
  const [sims, setSims] = useState<Sim[] | null>(null);
  const [step, setStep] = useState<OnboardingStep>('promise');
  const [resumedAt, setResumedAt] = useState<OnboardingStep | null>(null);
  const [operator, setOperator] = useState<Operator>('Jio');
  const [forwarding, setForwarding] = useState<ForwardingState>(idleForwarding);
  const [name, setName] = useState('');

  useEffect(() => {
    let live = true;
    Promise.all([api.onboarding.getSims(), api.onboarding.getResume()])
      .then(([found, resume]) => {
        if (!live) {
          return;
        }
        setSims(found);
        if (found.length > 0) {
          setOperator(found[0].operator);
        }
        if (resume && resume !== 'promise') {
          setStep(resume);
          setResumedAt(resume);
        }
      })
      .catch(() => {
        if (live) {
          setSims([]);
        }
      });
    return () => {
      live = false;
    };
  }, [api]);

  const steps = stepsFor(sims?.length ?? 1);

  const go = useCallback(
    (to: OnboardingStep) => {
      setStep(to);
      api.onboarding.saveProgress(to).catch(() => {});
    },
    [api],
  );
  const next = useCallback(() => {
    const i = steps.indexOf(step);
    go(steps[Math.min(i + 1, steps.length - 1)]);
  }, [go, step, steps]);
  const back = canGoBack(step)
    ? () => go(steps[Math.max(steps.indexOf(step) - 1, 0)])
    : undefined;
  const goBack = back ?? (() => {});

  if (!sims) {
    return <View style={[styles.root, {backgroundColor: colors.paper}]} />;
  }

  const banner = resumedAt ? (
    <Pressable
      testID="resume-strip"
      accessibilityRole="button"
      onPress={() => setResumedAt(null)}
      style={[
        styles.strip,
        {
          paddingHorizontal: metrics.screenPadding,
          backgroundColor: colors.accentWash,
        },
      ]}>
      <Text variant="body" style={styles.flex}>
        {strings.onb.resume(strings.onb.stepName[resumedAt])}
      </Text>
      <Icon name="chevron" size={20} color="accent" />
    </Pressable>
  ) : null;

  const permission = permissionOf(step);
  let screen: React.ReactNode;
  if (permission) {
    screen = (
      <PermissionStep
        key={permission}
        kind={permission}
        onBack={goBack}
        onNext={(granted, scope) => {
          if (permission === 'contacts') {
            api.onboarding
              .setContactScope(granted && scope ? scope : 'none')
              .catch(() => {});
          }
          next();
        }}
      />
    );
  } else {
    switch (step) {
      case 'promise':
        screen = <PromiseStep onNext={next} />;
        break;
      case 'verify':
        screen = api.onboarding.callVerify ? (
          <CallVerifyStep
            verify={api.onboarding.callVerify}
            onBack={goBack}
            onVerified={next}
          />
        ) : (
          <VerifyStep onBack={goBack} onVerified={next} />
        );
        break;
      case 'language':
        screen = (
          <LanguageStep
            onNext={code => {
              api.onboarding.setLanguage(code).catch(() => {});
              next();
            }}
          />
        );
        break;
      case 'consent':
        screen = (
          <ConsentStep
            onBack={goBack}
            onNext={choices => {
              api.onboarding.saveConsent(choices).catch(() => {});
              next();
            }}
          />
        );
        break;
      case 'sim':
        screen = (
          <SimStep
            sims={sims}
            onBack={goBack}
            onNext={sim => {
              setOperator(sim.operator);
              next();
            }}
          />
        );
        break;
      case 'forwarding':
        screen = api.onboarding.guided ? (
          <GuidedForwardingStep
            state={forwarding}
            onState={setForwarding}
            onBack={goBack}
            onTest={next}
          />
        ) : (
          <ForwardingStep
            operator={operator}
            onOperator={o => {
              setOperator(o);
              setForwarding(idleForwarding);
            }}
            state={forwarding}
            onState={setForwarding}
            onBack={goBack}
            onTest={next}
          />
        );
        break;
      case 'test':
        screen = (
          <TestCallStep
            operator={operator}
            onPassed={next}
            onByHand={() => {
              // Declining a call is the "busy" condition, so that is the one to redo.
              setForwarding({
                ...forwarding,
                busy: api.onboarding.guided ? 'idle' : 'failed',
              });
              go('forwarding');
            }}
          />
        );
        break;
      case 'teach':
        screen = <TeachStep onDone={next} />;
        break;
      case 'name':
        screen = (
          <NameStep
            onBack={goBack}
            onNext={n => {
              setName(n);
              next();
            }}
          />
        );
        break;
      case 'demo':
        screen = <DemoStep name={name} onBack={goBack} onNext={next} />;
        break;
      default:
        screen = (
          <DoneStep
            onHome={() => {
              api.onboarding.complete().catch(() => {});
              onDone();
            }}
          />
        );
    }
  }

  return <StepBanner.Provider value={banner}>{screen}</StepBanner.Provider>;
}

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  strip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
});
