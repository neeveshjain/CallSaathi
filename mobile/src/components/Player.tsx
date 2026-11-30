import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {AudioRef} from '../api/types';
import {formatDuration} from '../lib/format';
import {strings} from '../strings';
import {useTheme} from '../theme/ThemeProvider';
import {usePlayback} from './AudioProvider';
import {Icon} from './Icon';
import {Text} from './Text';

type Props = {
  /** Identifies the recording, so only one plays at a time. */
  id: string;
  audio?: AudioRef;
  /** Length of the call, shown before playback starts. */
  durationSec: number;
  /** compact: a pill for a card's action row. large: 64dp with a waveform. */
  size?: 'compact' | 'large';
};

const BARS = 24;

/** Fixed bar heights per recording: decoration, not a real waveform. */
function barHeights(id: string): number[] {
  let seed = 7;
  for (let i = 0; i < id.length; i++) {
    seed = (seed * 31 + id.charCodeAt(i)) % 9973;
  }
  return Array.from({length: BARS}, (_, i) => {
    seed = (seed * 137 + 11 + i) % 9973;
    return 0.25 + (seed % 75) / 100;
  });
}

export function Player({id, audio, durationSec, size = 'compact'}: Props) {
  const {colors, metrics, scheme} = useTheme();
  const pb = usePlayback(id, audio);
  const total = formatDuration(durationSec);
  const progress = pb.length > 0 ? Math.min(1, pb.position / pb.length) : 0;
  const label = !pb.available
    ? strings.calls.noAudio
    : pb.starting
      ? strings.home.starting
      : `${pb.playing ? strings.calls.pause : strings.calls.play}, ${total}`;
  const sunken = {
    backgroundColor: colors.surfaceSunken,
    borderColor: colors.hairline,
    borderWidth: scheme === 'dark' ? 1 : 0,
  };
  const glyphSize = size === 'large' ? 24 : 16;
  const glyph = pb.starting ? (
    <ActivityIndicator
      testID={`player-starting-${id}`}
      size="small"
      color={colors.accent}
      style={{width: glyphSize, height: glyphSize}}
    />
  ) : (
    <Icon
      name={pb.playing ? 'pause' : 'play'}
      size={glyphSize}
      color={pb.available ? (size === 'large' ? 'accent' : 'ink') : 'inkFaint'}
    />
  );

  if (size === 'compact') {
    return (
      <Pressable
        testID={`player-${id}`}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{disabled: !pb.available}}
        disabled={!pb.available}
        onPress={pb.toggle}
        hitSlop={4}
        style={[styles.compact, sunken]}>
        {glyph}
        <Text
          variant="label"
          color={pb.available ? 'ink' : 'inkFaint'}
          tabular
          style={styles.compactText}>
          {total}
        </Text>
      </Pressable>
    );
  }

  const heights = barHeights(id);
  const elapsed = formatDuration(
    pb.length > 0 ? (pb.position / pb.length) * durationSec : 0,
  );
  return (
    <Pressable
      testID={`player-${id}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !pb.available}}
      disabled={!pb.available}
      onPress={pb.toggle}
      style={[
        styles.large,
        sunken,
        {minHeight: 64, paddingHorizontal: metrics.cardPadding},
      ]}>
      {glyph}
      <View style={styles.bars}>
        {heights.map((h, i) => (
          <View
            key={i}
            style={{
              width: 3,
              height: 32 * h,
              borderRadius: 1.5,
              backgroundColor:
                i / BARS < progress ? colors.accent : colors.inkFaint,
            }}
          />
        ))}
      </View>
      <Text variant="caption" color="inkMuted" tabular>
        {`${elapsed} / ${total}`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  compact: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  compactText: {marginLeft: 6},
  large: {flexDirection: 'row', alignItems: 'center', borderRadius: 12},
  bars: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 12,
    height: 32,
  },
});
