import React, {useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {useApi} from '../../api/ApiProvider';
import {SendCodeProblem} from '../../api/types';
import {Button} from '../../components/Button';
import {KEYBOARD_DONE_ID} from '../../components/KeyboardDone';
import {Icon} from '../../components/Icon';
import {Text} from '../../components/Text';
import {formatDuration, formatNumber} from '../../lib/format';
import {fontFamily} from '../../lib/script';
import {strings} from '../../strings';
import {useTheme} from '../../theme/ThemeProvider';
import {StepLayout} from './StepLayout';

const RESEND_SECONDS = 30;
const CODE_LENGTH = 6;

type CodeState = 'entering' | 'checking' | 'wrong' | 'expired';

type Props = {
  onBack: () => void;
  onVerified: (number: string) => void;
};

/**
 * Number and code (P-02). Red is used for exactly one thing here: a code
 * that was typed and rejected. An expired code is attention, and it always
 * comes with a way out.
 */
/**
 * The ten digits of an Indian mobile number, however it was typed or
 * filled in: "+91 98765 43210", "09876543210" and "9876543210" all give
 * "9876543210".
 */
export function localDigits(text: string): string {
  const digits = text.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(2, 12);
  }
  if (digits.length > 10 && digits.startsWith('0')) {
    return digits.slice(1, 11);
  }
  return digits.slice(0, 10);
}

export function VerifyStep({onBack, onVerified}: Props) {
  const {colors, scheme} = useTheme();
  const api = useApi();
  const [digits, setDigits] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [state, setState] = useState<CodeState>('entering');
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<SendCodeProblem | null>(null);
  const input = useRef<React.ElementRef<typeof TextInput>>(null);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const id = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const number = `+91${digits}`;
  const sunken = {
    backgroundColor: colors.surfaceSunken,
    borderColor: colors.hairline,
    borderWidth: scheme === 'dark' ? 1 : 0,
  };

  const send = () => {
    setSending(true);
    setProblem(null);
    api.onboarding
      .sendCode(number)
      .catch((): SendCodeProblem => 'failed')
      .then(failed => {
        setSending(false);
        if (failed) {
          // Nothing was sent: say why, and stay where the user can fix it.
          setProblem(failed);
          return;
        }
        setSent(true);
        setCode('');
        setState('entering');
        setCooldown(RESEND_SECONDS);
      });
  };
  const notSent = problem ? (
    <View style={[styles.row, styles.gapLg]} accessibilityLiveRegion="polite">
      <Icon name="alert" size={16} color="attention" />
      <Text testID="send-problem" variant="body" style={styles.problemText}>
        {strings.onb.number.problem[problem]}
      </Text>
    </View>
  ) : null;

  const onCode = (text: string) => {
    const next = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(next);
    if (state !== 'entering') {
      setState('entering');
    }
    if (next.length === CODE_LENGTH) {
      setState('checking');
      api.onboarding
        .verifyCode(next)
        .then(result => {
          if (result === 'ok') {
            onVerified(number);
          } else if (result === 'expired') {
            setCode('');
            setCooldown(0);
            setState('expired');
          } else {
            setState('wrong');
          }
        })
        .catch(() => setState('wrong'));
    }
  };

  if (!sent) {
    const s = strings.onb.number;
    return (
      <StepLayout
        testID="step-number"
        hasInput
        onBack={onBack}
        footer={
          <Button
            testID="send-code"
            label={s.send}
            disabled={digits.length !== 10 || sending}
            onPress={send}
          />
        }>
        <Text variant="title" accessibilityRole="header">
          {s.title}
        </Text>
        <Text variant="body" color="inkMuted" style={styles.gapSm}>
          {s.body}
        </Text>
        <View style={[styles.numberField, sunken]}>
          <Text variant="title" weight="400" color="inkMuted" tabular>
            +91
          </Text>
          <TextInput
            inputAccessoryViewID={KEYBOARD_DONE_ID}
            testID="number-input"
            accessibilityLabel={s.label}
            value={digits}
            onChangeText={t => setDigits(localDigits(t))}
            keyboardType="number-pad"
            // The phone offers the user's own number above the keyboard.
            // It arrives as "+91 98765 43210", so there is no length cap
            // here: localDigits keeps the ten digits that matter.
            textContentType="telephoneNumber"
            autoComplete="tel"
            autoFocus
            style={[
              styles.numberInput,
              {color: colors.ink, fontFamily: fontFamily('latin', '400')},
            ]}
          />
        </View>
        {notSent}
      </StepLayout>
    );
  }

  const s = strings.onb.code;
  const expired = state === 'expired';
  return (
    <StepLayout
      testID="step-code"
      hasInput
      onBack={() => setSent(false)}
      footer={
        expired ? (
          <Button testID="resend-code" label={s.resend} onPress={send} />
        ) : undefined
      }>
      <Text variant="title" accessibilityRole="header">
        {s.title}
      </Text>
      <Text variant="body" color="inkMuted" tabular style={styles.gapSm}>
        {s.sentTo(formatNumber(number))}
        <Text
          variant="body"
          color="accent"
          accessibilityRole="link"
          onPress={() => setSent(false)}>
          {s.change}
        </Text>
      </Text>
      <Pressable
        accessibilityLabel={s.label}
        onPress={() => input.current?.focus()}
        style={styles.boxes}>
        {Array.from({length: CODE_LENGTH}, (_, i) => {
          const wrong = state === 'wrong';
          // The accent border leads the cursor: it marks the next empty box.
          const next = !wrong && !expired && i === code.length;
          return (
            <View
              key={i}
              testID={`code-box-${i}`}
              style={[
                styles.box,
                sunken,
                wrong
                  ? {borderWidth: 2, borderColor: colors.danger}
                  : next
                    ? {borderWidth: 2, borderColor: colors.accent}
                    : null,
              ]}>
              <Text variant="title" weight="400" tabular>
                {code[i] ?? ''}
              </Text>
            </View>
          );
        })}
      </Pressable>
      <TextInput
        inputAccessoryViewID={KEYBOARD_DONE_ID}
        ref={input}
        testID="code-input"
        accessibilityLabel={s.label}
        value={code}
        onChangeText={onCode}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus
        maxLength={CODE_LENGTH}
        caretHidden
        style={styles.hidden}
      />
      {notSent}
      {state === 'wrong' ? (
        <Text
          variant="body"
          color="danger"
          accessibilityLiveRegion="polite"
          style={styles.gapLg}>
          {s.wrong}
        </Text>
      ) : null}
      {expired ? (
        <View
          style={[styles.row, styles.gapLg]}
          accessibilityLiveRegion="polite">
          <Icon name="alert" size={16} color="attention" />
          <Text variant="body" style={styles.expiredText}>
            {s.expired}
          </Text>
        </View>
      ) : cooldown > 0 ? (
        <Text variant="label" color="inkMuted" tabular style={styles.gapLg}>
          {s.resendIn(formatDuration(cooldown))}
        </Text>
      ) : (
        <View style={styles.resend}>
          <Button
            testID="resend-code"
            kind="text"
            label={s.resend}
            onPress={send}
          />
        </View>
      )}
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center'},
  gapSm: {marginTop: 8},
  gapLg: {marginTop: 16},
  numberField: {
    height: 56,
    marginTop: 24,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  numberInput: {flex: 1, marginLeft: 12, fontSize: 24, paddingVertical: 0},
  boxes: {flexDirection: 'row', marginTop: 24},
  box: {
    width: 48,
    height: 56,
    marginRight: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hidden: {position: 'absolute', opacity: 0, height: 1, width: 1},
  expiredText: {marginLeft: 8},
  problemText: {flex: 1, marginLeft: 8},
  resend: {marginTop: 4, alignItems: 'flex-start', marginLeft: -12},
});
