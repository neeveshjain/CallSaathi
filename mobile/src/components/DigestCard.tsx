import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {Digest} from '../api/types';
import {formatDuration, formatTime} from '../lib/format';
import {usePlayback} from './AudioProvider';
import {strings} from '../strings';
import {useTheme} from '../theme/ThemeProvider';
import {Chip} from './Chip';
import {Icon} from './Icon';
import {Text} from './Text';

type Props = {
  digest: Digest;
  onPlay: (id: string) => void;
  /** Small muted chip under the text, e.g. "last updated 11:04 am". */
  chip?: string;
};

/**
 * The latest spoken summary (P-14). The text is always readable without
 * playing it (SUM-10). An unplayed digest has a 3dp accent left edge.
 */
export function DigestCard({digest, onPlay, chip}: Props) {
  const {colors, metrics, scheme} = useTheme();
  const duration = formatDuration(digest.durationSec);
  const badge =
    digest.badge === 'quiet'
      ? strings.quiet.whileQuiet
      : digest.badge === 'held'
        ? strings.quiet.held
        : digest.badge === 'on_demand'
          ? strings.quiet.onDemand
          : undefined;
  const chips = [badge, chip].filter((c): c is string => !!c);
  // Where the digest can be spoken, the button plays and pauses it.
  const playback = usePlayback(`digest-${digest.id}`, digest.audio);
  // On real data a digest has spoken audio only when the server can make
  // speech; without it there is nothing to play, so no player is shown.
  const hasPlayer = digest.audio !== undefined || digest.calls === undefined;
  const calls = digest.calls ?? [];
  // How far through the spoken digest playback is, 0 to 1. The player
  // reports the real length once the sound has loaded.
  const length = playback.length > 0 ? playback.length : digest.durationSec;
  const progress =
    length > 0 ? Math.min(1, Math.max(0, playback.position / length)) : 0;
  const begun = playback.position > 0;
  return (
    <View
      testID={`digest-${digest.id}`}
      style={[
        styles.card,
        {
          padding: metrics.cardPadding,
          borderRadius: metrics.radiusCard,
          borderColor: colors.hairline,
          backgroundColor: colors.surface,
        },
        digest.played
          ? null
          : {borderLeftWidth: 3, borderLeftColor: colors.accent},
      ]}>
      {calls.length > 0 ? (
        <View>
          <Text variant="bodyLarge" weight="600">
            {digest.lines[0]}
          </Text>
          {calls.map(call => (
            <View
              key={call.id}
              testID={`digest-call-${call.id}`}
              style={[styles.call, {borderTopColor: colors.hairline}]}>
              <View style={styles.callHead}>
                <Text
                  variant="body"
                  weight="600"
                  color={call.tone === 'scam' ? 'danger' : 'ink'}
                  numberOfLines={1}
                  style={styles.who}>
                  {call.who}
                </Text>
                <Text variant="caption" color="inkMuted" tabular>
                  {formatTime(call.at)}
                </Text>
              </View>
              <Text
                variant="body"
                color={call.tone === 'declined' ? 'inkMuted' : 'ink'}>
                {call.text}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        digest.lines.map((line, i) => (
          <Text key={i} variant="bodyLarge">
            {line}
          </Text>
        ))
      )}
      {chips.map(label => (
        <View key={label} style={styles.chip}>
          <Chip label={label} />
        </View>
      ))}
      {hasPlayer ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            playback.starting
              ? strings.home.starting
              : `${strings.home.play}, ${duration}`
          }
          accessibilityState={{
            selected: digest.played,
            busy: playback.starting,
          }}
          onPress={() => {
            playback.toggle();
            onPlay(digest.id);
          }}
          style={[
            styles.player,
            {
              minHeight: metrics.touchTarget,
              borderRadius: metrics.radiusControl,
              backgroundColor: colors.surfaceSunken,
              borderColor: colors.hairline,
              borderWidth: scheme === 'dark' ? 1 : 0,
            },
          ]}>
          {playback.starting ? (
            <ActivityIndicator
              testID="digest-starting"
              size="small"
              color={colors.accent}
              style={styles.spinner}
            />
          ) : (
            <Icon
              name={playback.playing ? 'pause' : 'play'}
              color={digest.played && !playback.playing ? 'inkMuted' : 'accent'}
            />
          )}
          <View
            testID="digest-progress"
            accessibilityRole="progressbar"
            accessibilityValue={{
              min: 0,
              max: 100,
              now: Math.round(progress * 100),
            }}
            style={[styles.track, {backgroundColor: colors.hairline}]}>
            <View
              style={[
                styles.fill,
                {
                  width: `${progress * 100}%`,
                  backgroundColor: colors.accent,
                },
              ]}
            />
          </View>
          <Text variant="caption" color="inkMuted" tabular>
            {playback.starting
              ? strings.home.starting
              : begun
                ? `${formatDuration(playback.position)} / ${formatDuration(length)}`
                : duration}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {borderWidth: 1},
  chip: {marginTop: 8},
  call: {marginTop: 10, paddingTop: 10, borderTopWidth: 1},
  callHead: {flexDirection: 'row', alignItems: 'baseline'},
  who: {flex: 1, marginRight: 12},
  player: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  spinner: {width: 24, height: 24},
  track: {
    flex: 1,
    height: 4,
    marginHorizontal: 12,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {height: 4, borderRadius: 2},
});
