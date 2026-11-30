import React, {useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {useApi} from '../../api/ApiProvider';
import {Operator, VoiceSession, VoiceState} from '../../api/types';
import {usePlayback} from '../../components/AudioProvider';
import {Button} from '../../components/Button';
import {KEYBOARD_DONE_ID} from '../../components/KeyboardDone';
import {Icon} from '../../components/Icon';
import {Player} from '../../components/Player';
import {Text} from '../../components/Text';
import {useUndoBar} from '../../components/UndoBar';
import {
  Disambiguation,
  ReadBack,
  VoiceOrb,
} from '../../components/VoiceOverlay';
import {fontFamily} from '../../lib/script';
import {strings} from '../../strings';
import {useTheme} from '../../theme/ThemeProvider';
import {StepLayout} from './StepLayout';

type TestProps = {
  operator: Operator;
  onPassed: () => void;
  onByHand: () => void;
};

/**
 * The test call (P-09). It starts by itself and has no button of its own
 * to pass it by. The setup flow puts "Skip" in the top bar of this and
 * the other steps that wait on something (D-104).
 */
export function TestCallStep({operator, onPassed, onByHand}: TestProps) {
  const api = useApi();
  const s = strings.onb.test;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    attempt: number;
    outcome: 'success' | 'no_forward' | 'timeout';
  } | null>(null);

  useEffect(() => {
    let live = true;
    api.onboarding
      .placeTestCall(operator)
      .then(outcome => {
        if (live) {
          setResult({attempt, outcome});
        }
      })
      .catch(() => {
        if (live) {
          setResult({attempt, outcome: 'timeout'});
        }
      });
    return () => {
      live = false;
    };
  }, [api, operator, attempt]);

  const current = result && result.attempt === attempt ? result.outcome : null;
  const guided = api.onboarding.guided;

  if (current === null) {
    return (
      <StepLayout testID="step-test-calling" centered>
        <CallingDots />
        <Text variant="title" align="center" style={styles.gapXxl}>
          {guided ? s.guidedTitle : s.calling}
        </Text>
        <Text
          variant="bodyLarge"
          color="inkMuted"
          align="center"
          style={styles.gapMd}>
          {guided ? s.guidedBody : s.callingBody}
        </Text>
        {guided ? (
          <Text
            variant="label"
            color="inkMuted"
            align="center"
            style={styles.gapXl}>
            {s.guidedWaiting}
          </Text>
        ) : null}
      </StepLayout>
    );
  }
  if (current === 'success') {
    return (
      <StepLayout
        testID="step-test-success"
        centered
        footer={
          <Button testID="test-teach" label={s.teach} onPress={onPassed} />
        }>
        <Icon name="check" size={64} color="ok" />
        <Text variant="title" align="center" style={styles.gapXl}>
          {s.working}
        </Text>
        <Text
          variant="bodyLarge"
          color="inkMuted"
          align="center"
          style={styles.gapMd}>
          {s.workingBody}
        </Text>
      </StepLayout>
    );
  }
  return (
    <StepLayout
      testID="step-test-failed"
      centered
      footer={
        <>
          <Button
            testID="test-retry"
            label={s.tryAgain}
            onPress={() => setAttempt(a => a + 1)}
          />
          <View style={styles.gapSm} />
          <Button kind="text" label={s.byHand} onPress={onByHand} />
        </>
      }>
      <Icon name="alert" size={64} color="attention" />
      <Text variant="title" align="center" style={styles.gapXl}>
        {s.failed}
      </Text>
      <Text
        variant="bodyLarge"
        color="inkMuted"
        align="center"
        style={styles.gapMd}>
        {current === 'no_forward'
          ? s.noForward
          : guided
            ? s.guidedTimeout
            : s.timeout}
      </Text>
    </StepLayout>
  );
}

function CallingDots() {
  const {colors} = useTheme();
  const [on, setOn] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setOn(n => (n + 1) % 3), 400);
    return () => clearInterval(id);
  }, []);
  return (
    <View
      style={styles.row}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {[0, 1, 2].map(i => (
        <View
          key={i}
          style={[
            styles.callDot,
            {backgroundColor: colors.accent, opacity: i === on ? 1 : 0.35},
          ]}
        />
      ))}
    </View>
  );
}

/**
 * The spoken setup conversation (P-10, P-11). Rules are created only by
 * speaking or by "Type instead"; there is no form anywhere in this flow.
 */
export function TeachStep({onDone}: {onDone: () => void}) {
  const {colors, metrics, scheme} = useTheme();
  const api = useApi();
  const s = strings.onb.teach;
  const [session] = useState<VoiceSession>(() => api.openVoiceSession('setup'));
  const [state, setState] = useState<VoiceState>({
    phase: 'listening',
    transcript: '',
  });
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    const off = session.subscribe(next => {
      if (next.phase === 'done') {
        onDone();
      } else {
        setState(next);
      }
    });
    return () => {
      off();
      session.close();
    };
  }, [session, onDone]);

  if (state.phase === 'confirming') {
    return (
      <StepLayout
        testID="step-teach-readback"
        footer={
          <>
            <Button
              testID="voice-yes"
              label={strings.voice.yes}
              onPress={() => session.confirm(true)}
            />
            <View style={styles.gapSm} />
            <Button
              testID="voice-no"
              kind="outline"
              label={strings.voice.no}
              onPress={() => session.confirm(false)}
            />
          </>
        }>
        <ReadBack lines={state.readBack} alwaysList />
      </StepLayout>
    );
  }
  if (state.phase === 'choosing') {
    return (
      <StepLayout testID="step-teach-choose">
        <Disambiguation
          question={state.question}
          options={state.options}
          onChoose={id => session.choose(id)}
          onSayAgain={() => session.retry()}
        />
      </StepLayout>
    );
  }

  const listening = state.phase === 'listening';
  const transcript =
    state.phase === 'listening' || state.phase === 'thinking'
      ? state.transcript
      : state.phase === 'error'
        ? strings.voice.error
        : state.phase === 'speaking'
          ? state.text
          : '';
  return (
    <StepLayout testID="step-teach" hasInput={typing}>
      <View style={styles.third}>
        <Text variant="title" align="center" accessibilityRole="header">
          {s.question}
        </Text>
      </View>
      <View style={styles.third}>
        <Text
          testID="teach-transcript"
          variant="headline"
          color={listening ? 'inkMuted' : 'ink'}
          align="center"
          numberOfLines={4}>
          {transcript}
        </Text>
      </View>
      {typing ? (
        <View style={styles.typeRow}>
          <TextInput
            inputAccessoryViewID={KEYBOARD_DONE_ID}
            testID="teach-input"
            accessibilityLabel={s.typeInstead}
            placeholder={s.typePlaceholder}
            placeholderTextColor={colors.inkFaint}
            value={typed}
            onChangeText={setTyped}
            autoFocus
            multiline
            style={[
              styles.typeInput,
              {
                color: colors.ink,
                fontFamily: fontFamily('latin', '400'),
                borderRadius: metrics.radiusControl,
                backgroundColor: colors.surfaceSunken,
                borderColor: colors.hairline,
                borderWidth: scheme === 'dark' ? 1 : 0,
              },
            ]}
          />
          <Button
            testID="teach-send"
            kind="text"
            label={s.send}
            disabled={!typed.trim()}
            onPress={() => {
              session.sendText(typed);
              setTyping(false);
              setTyped('');
            }}
          />
        </View>
      ) : (
        <View style={styles.micArea}>
          <VoiceOrb
            mode={state.phase === 'thinking' ? 'thinking' : 'listening'}
            label={strings.voice.tapToStop}
            onPress={listening ? () => session.stopListening() : undefined}
          />
          <Text variant="label" color="inkMuted" align="center">
            {listening ? strings.voice.tapToStop : ' '}
          </Text>
          <View style={styles.typeInstead}>
            <Button
              testID="teach-type"
              kind="text"
              tone="inkMuted"
              label={s.typeInstead}
              onPress={() => setTyping(true)}
            />
          </View>
        </View>
      )}
    </StepLayout>
  );
}

type NameProps = {
  onBack: () => void;
  onNext: (name: string) => void;
};

/** How to say the user's name (P-12). Callers will hear it, so they approve it. */
export function NameStep({onBack, onNext}: NameProps) {
  const {colors, metrics, scheme} = useTheme();
  const api = useApi();
  const s = strings.onb.name;
  const [name, setName] = useState('');
  const [asked, setAsked] = useState(false);
  const [spelling, setSpelling] = useState(false);
  const [sounds, setSounds] = useState('');
  // What is said aloud: the name, or how the user typed that it sounds.
  // Each wording is its own recording, so a change is heard, not the old one.
  const said = sounds.trim() || name.trim();
  const preview = usePlayback(
    `name-preview-${said}`,
    api.onboarding.namePreview(said),
  );
  // Say it once on arriving, and again after a new spelling: the screen
  // asks "Did I say your name right?", so it has to have said it.
  const [sayToken, setSayToken] = useState(0);
  const toggle = preview.toggle;
  const toggleRef = useRef(toggle);
  useEffect(() => {
    toggleRef.current = toggle;
  });
  useEffect(() => {
    if (sayToken > 0) {
      toggleRef.current();
    }
  }, [sayToken]);
  const field = {
    color: colors.ink,
    fontFamily: fontFamily('latin', '400'),
    borderRadius: metrics.radiusControl,
    backgroundColor: colors.surfaceSunken,
    borderColor: colors.hairline,
    borderWidth: scheme === 'dark' ? 1 : 0,
  };

  if (!asked) {
    return (
      <StepLayout
        testID="step-name-ask"
        hasInput
        onBack={onBack}
        footer={
          <Button
            testID="name-next"
            label={s.next}
            disabled={!name.trim()}
            onPress={() => {
              api.onboarding.setName(name.trim()).catch(() => {});
              setSounds('');
              setAsked(true);
              setSayToken(n => n + 1);
            }}
          />
        }>
        <Text variant="title" accessibilityRole="header">
          {s.askTitle}
        </Text>
        <Text variant="body" color="inkMuted" style={styles.gapSm}>
          {s.askBody}
        </Text>
        <TextInput
          inputAccessoryViewID={KEYBOARD_DONE_ID}
          testID="name-input"
          accessibilityLabel={s.placeholder}
          placeholder={s.placeholder}
          placeholderTextColor={colors.inkFaint}
          value={name}
          onChangeText={setName}
          autoFocus
          autoCapitalize="words"
          style={[styles.field, field]}
        />
      </StepLayout>
    );
  }

  return (
    <StepLayout testID="step-name" hasInput onBack={() => setAsked(false)}>
      <Text variant="title" accessibilityRole="header">
        {s.title}
      </Text>
      <Text variant="body" color="inkMuted" style={styles.gapSm}>
        {s.body}
      </Text>
      <Pressable
        testID="name-play"
        accessibilityRole="button"
        accessibilityLabel={`${strings.calls.play}, ${name.trim()}`}
        onPress={preview.toggle}
        style={[
          styles.nameChip,
          {
            backgroundColor: colors.surfaceSunken,
            borderColor: colors.hairline,
            borderWidth: scheme === 'dark' ? 1 : 0,
          },
        ]}>
        <Icon
          name={preview.playing ? 'pause' : 'play'}
          size={32}
          color="accent"
        />
        <Text variant="headline" style={styles.nameText}>
          {name.trim()}
        </Text>
      </Pressable>
      <View style={styles.pair}>
        <View style={styles.flex}>
          <Button
            testID="name-right"
            label={s.right}
            onPress={() => onNext(name.trim())}
          />
        </View>
        <View style={styles.gap} />
        <View style={styles.flex}>
          <Button
            testID="name-again"
            kind="outline"
            label={s.again}
            onPress={preview.toggle}
          />
        </View>
      </View>
      {spelling ? (
        <TextInput
          inputAccessoryViewID={KEYBOARD_DONE_ID}
          testID="name-spell-input"
          accessibilityLabel={s.spellPlaceholder}
          placeholder={s.spellPlaceholder}
          placeholderTextColor={colors.inkFaint}
          value={sounds}
          onChangeText={setSounds}
          onSubmitEditing={() => {
            // The name stays as typed; only how it is said changes.
            api.onboarding.setName(name.trim(), sounds.trim()).catch(() => {});
            setSpelling(false);
            setSayToken(n => n + 1);
          }}
          autoFocus
          returnKeyType="done"
          style={[styles.field, field]}
        />
      ) : (
        <View style={styles.gapSm}>
          <Button
            testID="name-spell"
            kind="text"
            label={s.spell}
            onPress={() => setSpelling(true)}
          />
        </View>
      )}
    </StepLayout>
  );
}

/** A demo of what callers hear, then done (P-13). */
export function DemoStep({
  name,
  onBack,
  onNext,
}: {
  name: string;
  onBack: () => void;
  onNext: () => void;
}) {
  const {colors, metrics} = useTheme();
  const api = useApi();
  const notify = useUndoBar();
  const s = strings.onb.demo;
  const greeting = api.onboarding.greeting(name);
  return (
    <StepLayout
      testID="step-demo"
      onBack={onBack}
      footer={
        <>
          <Button testID="demo-good" label={s.good} onPress={onNext} />
          <View style={styles.gapSm} />
          <Button
            kind="text"
            label={s.changeVoice}
            onPress={() => notify({text: strings.notBuilt(s.changeVoice)})}
          />
        </>
      }>
      <Text variant="title" accessibilityRole="header">
        {s.title}
      </Text>
      <View
        style={[
          styles.greeting,
          {
            padding: metrics.cardPadding,
            borderRadius: metrics.radiusCard,
            borderColor: colors.hairline,
            backgroundColor: colors.surface,
          },
        ]}>
        <Text variant="bodyLarge">{`“${greeting.text}”`}</Text>
        <View style={styles.gapMd}>
          <Player
            id="greeting"
            audio={greeting.audio}
            durationSec={greeting.durationSec}
            size="large"
          />
        </View>
      </View>
    </StepLayout>
  );
}

export function DoneStep({onHome}: {onHome: () => void}) {
  const s = strings.onb.done;
  return (
    <StepLayout
      testID="step-done"
      centered
      footer={<Button testID="done-home" label={s.home} onPress={onHome} />}>
      <Icon name="check" size={64} color="ok" />
      <Text variant="title" align="center" style={styles.gapXl}>
        {s.title}
      </Text>
      <Text
        variant="bodyLarge"
        color="inkMuted"
        align="center"
        style={styles.gapMd}>
        {s.body}
      </Text>
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  row: {flexDirection: 'row'},
  gap: {width: 12},
  gapSm: {marginTop: 8},
  gapMd: {marginTop: 12},
  gapXl: {marginTop: 24},
  gapXxl: {marginTop: 32},
  callDot: {width: 12, height: 12, borderRadius: 6, marginHorizontal: 6},
  third: {flex: 1, justifyContent: 'center', minHeight: 120},
  micArea: {alignItems: 'center', paddingBottom: 8},
  typeInstead: {alignSelf: 'flex-start', marginTop: 8, marginLeft: -12},
  typeRow: {flexDirection: 'row', alignItems: 'flex-end', paddingBottom: 16},
  typeInput: {
    flex: 1,
    minHeight: 56,
    maxHeight: 140,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 17,
  },
  field: {height: 56, marginTop: 24, paddingHorizontal: 16, fontSize: 17},
  nameChip: {
    height: 72,
    marginTop: 24,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameText: {marginLeft: 12},
  pair: {flexDirection: 'row', marginTop: 24},
  greeting: {marginTop: 24, borderWidth: 1},
});
