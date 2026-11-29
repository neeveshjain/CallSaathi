import React, {useEffect, useState} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {CallVerifyApi} from '../../api/types';
import {Button} from '../../components/Button';
import {Icon} from '../../components/Icon';
import {Text} from '../../components/Text';
import {openDialler} from '../../lib/dialler';
import {formatNumber, nationalNumber} from '../../lib/format';
import {strings} from '../../strings';
import {useTheme} from '../../theme/ThemeProvider';
import {StepLayout} from './StepLayout';

type Stage =
  | {at: 'intro'}
  | {at: 'starting'}
  | {at: 'waiting'; dial: string}
  | {at: 'heard'; dial: string; number: string}
  | {at: 'saving'; dial: string; number: string}
  | {at: 'problem'; why: 'hidden' | 'expired' | 'offline'};

type Props = {
  verify: CallVerifyApi;
  onBack: () => void;
  onVerified: (number: string) => void;
  /** How often to ask whether the call has arrived; shortened in tests. */
  everyMs?: number;
  dial?: (number: string) => Promise<boolean>;
};

/**
 * The user's number, proved by a call instead of a texted code. They call
 * the CallSaathi number from the SIM to protect; the number arrives with
 * the call, so nothing is typed, and it is saved only once they have said
 * it is theirs.
 */
export function CallVerifyStep({
  verify,
  onBack,
  onVerified,
  everyMs = 2000,
  dial = openDialler,
}: Props) {
  const {colors} = useTheme();
  const s = strings.onb.callVerify;
  const [stage, setStage] = useState<Stage>({at: 'intro'});

  const waitingFor = stage.at === 'waiting' ? stage.dial : null;
  useEffect(() => {
    if (!waitingFor) {
      return;
    }
    let live = true;
    const id = setInterval(() => {
      verify
        .status()
        .then(({state, number}) => {
          if (!live) {
            return;
          }
          if (state === 'heard') {
            setStage({at: 'heard', dial: waitingFor, number});
          } else if (state === 'hidden' || state === 'expired') {
            setStage({at: 'problem', why: state});
          }
        })
        // One missed check is not a failure; the next one may get through.
        .catch(() => {});
    }, everyMs);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [waitingFor, verify, everyMs]);

  const start = () => {
    setStage({at: 'starting'});
    verify
      .start()
      .then(({dial: number}) => {
        setStage({at: 'waiting', dial: number});
        return dial(number);
      })
      .catch(() => setStage({at: 'problem', why: 'offline'}));
  };

  const confirm = (dialled: string, number: string) => {
    setStage({at: 'saving', dial: dialled, number});
    verify
      .confirm()
      .then(() => onVerified(number))
      .catch(() => setStage({at: 'problem', why: 'offline'}));
  };

  if (stage.at === 'heard' || stage.at === 'saving') {
    const {dial: dialled, number} = stage;
    return (
      <StepLayout
        testID="step-verify-heard"
        onBack={onBack}
        footer={
          <>
            <Button
              testID="verify-yes"
              label={s.yes}
              disabled={stage.at === 'saving'}
              onPress={() => confirm(dialled, number)}
            />
            <Button
              testID="verify-no"
              kind="text"
              label={s.no}
              disabled={stage.at === 'saving'}
              onPress={start}
            />
          </>
        }>
        <Text variant="title" accessibilityRole="header">
          {s.heardTitle}
        </Text>
        <Text variant="title" weight="400" tabular style={styles.gapLg}>
          {formatNumber(number)}
        </Text>
        <Text variant="body" color="inkMuted" style={styles.gapSm}>
          {s.heardBody}
        </Text>
      </StepLayout>
    );
  }

  if (stage.at === 'waiting') {
    return (
      <StepLayout
        testID="step-verify-waiting"
        onBack={onBack}
        footer={
          <Button
            testID="verify-call-again"
            kind="outline"
            label={s.callAgain}
            onPress={() => dial(stage.dial).catch(() => {})}
          />
        }>
        <Text variant="title" accessibilityRole="header">
          {s.waitingTitle}
        </Text>
        <Text variant="body" color="inkMuted" style={styles.gapSm}>
          {s.waitingBody(nationalNumber(stage.dial))}
        </Text>
        <View style={[styles.row, styles.gapLg]}>
          <ActivityIndicator color={colors.accent} />
          <Text
            variant="body"
            accessibilityLiveRegion="polite"
            style={styles.beside}>
            {s.listening}
          </Text>
        </View>
      </StepLayout>
    );
  }

  const busy = stage.at === 'starting';
  return (
    <StepLayout
      testID="step-verify-call"
      onBack={onBack}
      footer={
        <Button
          testID="verify-call"
          label={stage.at === 'problem' ? s.tryAgain : s.call}
          disabled={busy}
          onPress={start}
        />
      }>
      <Text variant="title" accessibilityRole="header">
        {s.title}
      </Text>
      <Text variant="body" color="inkMuted" style={styles.gapSm}>
        {s.body}
      </Text>
      {stage.at === 'problem' ? (
        <View
          style={[styles.row, styles.gapLg]}
          accessibilityLiveRegion="polite">
          <Icon name="alert" size={16} color="attention" />
          <Text variant="body" style={styles.beside}>
            {s.problem[stage.why]}
          </Text>
        </View>
      ) : null}
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'flex-start'},
  beside: {flex: 1, marginLeft: 8},
  gapSm: {marginTop: 8},
  gapLg: {marginTop: 24},
});
