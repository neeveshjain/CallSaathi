import React, {useState} from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {useApi} from '../../api/ApiProvider';
import {LanguageCode, Voice} from '../../api/types';
import {usePlayback} from '../../components/AudioProvider';
import {Button} from '../../components/Button';
import {Icon} from '../../components/Icon';
import {Player} from '../../components/Player';
import {
  Group,
  Row,
  SectionLabel,
  SwitchRow,
} from '../../components/SettingsBits';
import {Sheet} from '../../components/Sheet';
import {Text} from '../../components/Text';
import {useUndoBar} from '../../components/UndoBar';
import {languageOf, languages} from '../../lib/languages';
import {strings} from '../../strings';
import {useTheme} from '../../theme/ThemeProvider';
import {SettingsFrame, useSettings} from './useSettings';

const s = strings.set.languages;

function VoiceRow({
  voice,
  selected,
  first,
  onSelect,
}: {
  voice: Voice;
  selected: boolean;
  first: boolean;
  onSelect: () => void;
}) {
  const {colors, metrics} = useTheme();
  const api = useApi();
  const sample = usePlayback(
    `voice-${voice.id}`,
    api.onboarding.namePreview(undefined, voice.id),
  );
  const label = s.voiceRow(voice.name, voice.description);
  return (
    <Pressable
      testID={`voice-${voice.id}`}
      accessibilityRole="radio"
      accessibilityState={{selected}}
      onPress={onSelect}
      style={[
        styles.voice,
        {
          paddingRight: metrics.cardPadding,
          borderTopWidth: first ? 0 : 1,
          borderTopColor: colors.hairline,
          backgroundColor: selected ? colors.accentWash : 'transparent',
        },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${strings.calls.play}, ${label}`}
        onPress={sample.toggle}
        style={styles.play}>
        <Icon name={sample.playing ? 'pause' : 'play'} color="accent" />
      </Pressable>
      <Text variant="bodyLarge" style={styles.flex}>
        {label}
      </Text>
      {selected ? <Icon name="check" color="accent" /> : null}
    </Pressable>
  );
}

/**
 * Languages and voice (P-54): the language the agent speaks to the user in
 * and the languages callers may speak are two settings, never merged.
 */
export function LanguagesScreen({onBack}: {onBack: () => void}) {
  const api = useApi();
  const notify = useUndoBar();
  const {state, save, reload} = useSettings();
  const [picking, setPicking] = useState(false);
  // The name callers hear. It is the user's to set, here or in setup.
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const {colors} = useTheme();
  return (
    <SettingsFrame
      title={strings.you.languages}
      onBack={onBack}
      state={state}
      reload={reload}>
      {settings => {
        const mine = languageOf(settings.language);
        const voices = settings.voices.filter(
          v => v.language === settings.language,
        );
        const greeting = api.onboarding.greeting(settings.userName);
        const toggleCaller = (code: LanguageCode, on: boolean) => {
          const next = on
            ? [...settings.callerLanguages, code]
            : settings.callerLanguages.filter(c => c !== code);
          if (next.length === 0) {
            notify({text: s.keepOne});
            return;
          }
          save({callerLanguages: next});
        };
        return (
          <>
            <SectionLabel>{s.iSpeak}</SectionLabel>
            <Group>
              <Row
                testID="language-mine"
                first
                label={`${mine.own} ${mine.own === mine.english ? '' : mine.english}`.trim()}
                onPress={() => setPicking(true)}
              />
            </Group>

            <SectionLabel>{s.callersMaySpeak}</SectionLabel>
            <Group>
              {languages.map((l, i) => (
                <SwitchRow
                  key={l.code}
                  testID={`caller-${l.code}`}
                  first={i === 0}
                  label={l.own}
                  value={settings.callerLanguages.includes(l.code)}
                  onChange={on => toggleCaller(l.code, on)}
                />
              ))}
            </Group>

            <SectionLabel>{s.myVoice}</SectionLabel>
            <Group>
              {(voices.length > 0 ? voices : settings.voices.slice(0, 2)).map(
                (v, i) => (
                  <VoiceRow
                    key={v.id}
                    voice={v}
                    first={i === 0}
                    selected={v.id === settings.voiceId}
                    onSelect={() => save({voiceId: v.id})}
                  />
                ),
              )}
            </Group>
            <Text variant="caption" color="inkMuted" style={styles.note}>
              {s.genderNote}
            </Text>

            <SectionLabel>{s.whatCallersHear}</SectionLabel>
            <Group>
              <Row
                testID="name-row"
                first
                label={s.yourName}
                value={settings.userName || s.nameNotSet}
                onPress={() => {
                  setName(settings.userName);
                  setNaming(true);
                }}
              />
            </Group>
            <Text variant="bodyLarge" style={styles.note}>
              {`“${greeting.text}”`}
            </Text>
            <View style={styles.note}>
              <Player
                id="settings-greeting"
                audio={greeting.audio}
                durationSec={greeting.durationSec}
                size="large"
              />
            </View>

            <Sheet
              visible={naming}
              onClose={() => setNaming(false)}
              testID="name-sheet">
              <Text variant="headline">{s.nameTitle}</Text>
              <TextInput
                testID="name-input"
                accessibilityLabel={s.namePlaceholder}
                placeholder={s.namePlaceholder}
                placeholderTextColor={colors.inkFaint}
                value={name}
                onChangeText={setName}
                autoFocus
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={40}
                style={[
                  styles.nameInput,
                  {
                    color: colors.ink,
                    borderColor: colors.hairline,
                    backgroundColor: colors.surfaceSunken,
                  },
                ]}
              />
              <Button
                testID="name-save"
                label={s.save}
                disabled={name.trim() === ''}
                onPress={() => {
                  setNaming(false);
                  save({userName: name.trim()});
                }}
              />
            </Sheet>

            <Sheet
              visible={picking}
              onClose={() => setPicking(false)}
              testID="language-sheet">
              <Text variant="headline">{s.iSpeak}</Text>
              {languages.map(l => (
                <Pressable
                  key={l.code}
                  testID={`pick-${l.code}`}
                  accessibilityRole="radio"
                  accessibilityState={{selected: l.code === settings.language}}
                  onPress={() => {
                    setPicking(false);
                    const voice = settings.voices.find(
                      v => v.language === l.code,
                    );
                    save({
                      language: l.code,
                      voiceId: voice ? voice.id : settings.voiceId,
                    });
                  }}
                  style={styles.pick}>
                  <View style={styles.flex}>
                    <Text variant="bodyLarge">{l.own}</Text>
                    <Text variant="caption" color="inkMuted">
                      {l.english}
                    </Text>
                  </View>
                  {l.code === settings.language ? (
                    <Icon name="check" color="accent" />
                  ) : null}
                </Pressable>
              ))}
            </Sheet>
          </>
        );
      }}
    </SettingsFrame>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  voice: {minHeight: 72, flexDirection: 'row', alignItems: 'center'},
  play: {width: 56, height: 56, alignItems: 'center', justifyContent: 'center'},
  note: {marginTop: 8},
  pick: {minHeight: 64, flexDirection: 'row', alignItems: 'center'},
  nameInput: {
    height: 56,
    marginTop: 16,
    marginBottom: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 12,
    fontSize: 17,
  },
});
