import React, {useState} from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useApi} from '../../api/ApiProvider';
import {HomeData} from '../../api/types';
import {Button} from '../../components/Button';
import {DigestCard} from '../../components/DigestCard';
import {ErrorCard} from '../../components/ErrorCard';
import {FamilyCard} from '../../components/FamilyCard';
import {Icon} from '../../components/Icon';
import {MicButton} from '../../components/MicButton';
import {QuietSheet} from '../../components/QuietSheet';
import {RepairCard} from '../../components/RepairCard';
import {Sheet} from '../../components/Sheet';
import {Skeleton} from '../../components/Skeleton';
import {StateLine, StateLineKind} from '../../components/StateLine';
import {ReminderSuggestionCard} from '../../components/SuggestionCards';
import {ApprovalCard} from '../../components/TaskCards';
import {useUndoBar} from '../../components/UndoBar';
import {Strip} from '../../components/Strip';
import {Text} from '../../components/Text';
import {formatDayMonth, formatTime} from '../../lib/format';
import {reachLine} from '../../lib/quiet';
import {strings} from '../../strings';
import {useTheme} from '../../theme/ThemeProvider';
import {useHome} from './useHome';

export type HomeActions = {
  /** Opens the voice overlay (P-19). */
  onTalk: () => void;
  /** Starts forwarding repair (P-56). */
  onRepairForwarding: () => void;
  /** Opens the plan screen (P-57). */
  onRenew: () => void;
  /** Starts the demo call (P-13). */
  onDemoCall: () => void;
  /** Guardian: opens the family dashboard (P-42). */
  onFamilyDetails: () => void;
  /** Guardian: helps the parent repair forwarding (P-41). */
  onHelpFamily: () => void;
};

const noop = () => {};
const defaultActions: HomeActions = {
  onTalk: noop,
  onRepairForwarding: noop,
  onRenew: noop,
  onDemoCall: noop,
  onFamilyDetails: noop,
  onHelpFamily: noop,
};

function stateLineFor(data: HomeData): {kind: StateLineKind; text: string} {
  const {status} = data;
  switch (status.kind) {
    case 'answering':
      return data.quiet
        ? {
            kind: 'quiet',
            text: strings.stateLine.quiet(
              formatTime(data.quiet.until),
              reachLine(data.priorityNames),
            ),
          }
        : {kind: 'ok', text: strings.stateLine.answering};
    case 'forwarding_broken':
      return {kind: 'attention', text: strings.stateLine.notAnswering};
    case 'payment_lapsed':
      return {kind: 'attention', text: strings.stateLine.paymentNeeded};
    case 'outage':
      return {kind: 'attention', text: strings.stateLine.trouble};
  }
}

/**
 * Home (P-14 to P-18, P-32): the state line, the latest digest, the microphone.
 * A broken product shows its repair card first and pushes the microphone
 * below the fold, because the one primary action is then not talking.
 */
type Props = {
  actions?: HomeActions;
  /** Change this to re-read Home, e.g. after a voice session. */
  refreshToken?: number;
};

export function HomeScreen({
  actions = defaultActions,
  refreshToken = 0,
}: Props) {
  const {colors, metrics} = useTheme();
  const insets = useSafeAreaInsets();
  const {height} = useWindowDimensions();
  const api = useApi();
  const {state, reload, refresh, play, answerReminder} = useHome(refreshToken);
  const notify = useUndoBar();
  const [quietOpen, setQuietOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [earlierOpen, setEarlierOpen] = useState(false);

  const pad = {paddingHorizontal: metrics.screenPadding};
  const root = [
    styles.root,
    {backgroundColor: colors.paper, paddingTop: insets.top},
  ];

  if (state.phase === 'loading') {
    return (
      <View style={root}>
        <StateLine kind="checking" text={strings.stateLine.checking} />
        <View style={[pad, styles.top]}>
          <Skeleton />
        </View>
      </View>
    );
  }

  if (state.phase === 'error') {
    return (
      <View style={root}>
        <StateLine kind="checking" text={strings.stateLine.checking} />
        <View style={[pad, styles.top]}>
          <ErrorCard
            testID="home-error"
            message={strings.home.loadError}
            onRetry={reload}
          />
        </View>
      </View>
    );
  }

  const data: HomeData = state.data;
  const line = stateLineFor(data);
  const failed = () => notify({text: strings.actionFailed});
  const broken =
    data.status.kind === 'forwarding_broken' ||
    data.status.kind === 'payment_lapsed';
  const onLinePress =
    data.status.kind === 'forwarding_broken'
      ? actions.onRepairForwarding
      : data.status.kind === 'payment_lapsed'
        ? actions.onRenew
        : line.kind === 'quiet'
          ? () => setEndOpen(true)
          : undefined;

  const [latest, ...earlier] = data.digests;
  const chip = data.lastUpdatedAt
    ? strings.home.lastUpdated(formatTime(data.lastUpdatedAt))
    : undefined;

  const family = data.family;
  const familyCard = family ? (
    <View style={{marginBottom: metrics.cardGap}}>
      <FamilyCard
        family={family}
        onCall={() => {
          Linking.openURL(`tel:${family.number}`).catch(failed);
        }}
        onWhatICanSee={actions.onFamilyDetails}
        onHelpFix={actions.onHelpFamily}
      />
    </View>
  ) : null;

  const repair =
    data.status.kind === 'forwarding_broken' ? (
      <RepairCard
        title={strings.repair.simTitle}
        body={strings.repair.simBody(formatTime(data.status.since))}
        actionLabel={strings.repair.simAction}
        onAction={actions.onRepairForwarding}
      />
    ) : data.status.kind === 'payment_lapsed' ? (
      <RepairCard
        title={strings.repair.planTitle(formatDayMonth(data.status.endedOn))}
        body={strings.repair.planBody}
        actionLabel={strings.repair.planAction}
        onAction={actions.onRenew}
      />
    ) : null;

  // One card for both: what is being shown is invented, and what is off
  // because the server has no key for it.
  const keys = data.keysNotSet ?? [];
  const keysNotice =
    data.demo || keys.length > 0 ? (
      <View
        testID="keys-not-set"
        style={{
          padding: metrics.cardPadding,
          borderRadius: metrics.radiusCard,
          marginBottom: metrics.cardGap,
          backgroundColor: colors.attentionWash,
        }}>
        {data.demo ? (
          <>
            <Text testID="demo-notice" variant="body" weight="500">
              {strings.home.demoTitle}
            </Text>
            <Text variant="caption" color="inkMuted" style={styles.keysBody}>
              {strings.home.demoBody}
            </Text>
          </>
        ) : null}
        {keys.length > 0 ? (
          <>
            <Text
              variant="body"
              weight="500"
              style={data.demo ? styles.keysNext : undefined}>
              {strings.home.keysNotSet(keys.join(', '))}
            </Text>
            <Text variant="caption" color="inkMuted" style={styles.keysBody}>
              {strings.home.keysNotSetBody}
            </Text>
          </>
        ) : null}
      </View>
    ) : null;

  const digestBlock = latest ? (
    <View>
      <Text variant="label" color="inkMuted" tabular style={styles.time}>
        {formatTime(latest.at)}
      </Text>
      <DigestCard digest={latest} onPlay={play} chip={chip} />
      {earlier.length > 0 ? (
        <View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{expanded: earlierOpen}}
            onPress={() => setEarlierOpen(open => !open)}
            style={[styles.disclosure, {minHeight: metrics.touchTarget}]}>
            <Text variant="body" color="inkMuted" style={styles.flex}>
              {strings.home.earlierToday}
            </Text>
            <View style={earlierOpen ? styles.chevronOpen : null}>
              <Icon name="chevron" size={20} color="inkMuted" />
            </View>
          </Pressable>
          {earlierOpen
            ? earlier.map(d => (
                <View key={d.id} style={{marginBottom: metrics.cardGap}}>
                  <Text
                    variant="label"
                    color="inkMuted"
                    tabular
                    style={styles.time}>
                    {formatTime(d.at)}
                  </Text>
                  <DigestCard digest={d} onPlay={play} />
                </View>
              ))
            : null}
        </View>
      ) : null}
      {(data.pendingBookings ?? []).map(b => (
        <View key={b.id} style={{marginTop: metrics.cardGap}}>
          <ApprovalCard
            booking={b}
            onAnswer={(x, approve) => {
              api.answerBooking(x.id, approve).then(refresh).catch(failed);
            }}
          />
        </View>
      ))}
      {(data.suggestedReminders ?? []).map(r => (
        <View key={r.id} style={{marginTop: metrics.cardGap}}>
          <ReminderSuggestionCard
            reminder={r}
            onSave={x => {
              answerReminder(x.id, true);
              notify({text: strings.suggestion.saved});
            }}
            onChange={() =>
              notify({text: strings.notBuilt(strings.suggestion.change)})
            }
            onDismiss={x => answerReminder(x.id, false)}
          />
        </View>
      ))}
    </View>
  ) : (
    <View testID="home-empty" style={styles.empty}>
      <Text variant="bodyLarge" color="inkMuted" align="center">
        {strings.home.emptyLine1}
      </Text>
      <Text variant="bodyLarge" color="inkMuted" align="center">
        {strings.home.emptyLine2}
      </Text>
    </View>
  );

  // The microphone block has a fixed shape so the button sits in the same
  // place on day one and day one hundred (P-15).
  const micBlock = (
    <View style={styles.micBlock}>
      <MicButton onPress={actions.onTalk} />
      <View style={{minHeight: metrics.touchTarget}}>
        {latest ? null : (
          <Button
            kind="text"
            label={strings.home.tryDemo}
            onPress={actions.onDemoCall}
            testID="demo-call"
          />
        )}
      </View>
    </View>
  );

  return (
    <View style={root}>
      <StateLine
        kind={line.kind}
        text={line.text}
        onPress={onLinePress}
        trailing={
          line.kind === 'ok' ? (
            <Pressable
              testID="quiet-button"
              accessibilityRole="button"
              accessibilityLabel={strings.quiet.button}
              onPress={() => setQuietOpen(true)}
              style={[
                styles.quietButton,
                {marginRight: metrics.screenPadding - 12},
              ]}>
              <Icon name="bell-off" color="inkMuted" />
            </Pressable>
          ) : null
        }
      />
      {data.offline ? <Strip text={strings.strips.offline} /> : null}
      {data.status.kind === 'outage' ? (
        <Strip text={strings.strips.outage} />
      ) : null}
      <ScrollView
        contentContainerStyle={[styles.scroll, pad]}
        showsVerticalScrollIndicator={false}>
        {broken ? (
          <>
            <View style={[styles.top, {minHeight: height}]}>
              {repair}
              <View style={{height: metrics.cardGap}} />
              {keysNotice}
              {familyCard}
              {digestBlock}
            </View>
            {micBlock}
          </>
        ) : (
          <>
            <View style={[styles.top, styles.flex]}>
              {keysNotice}
              {familyCard}
              {digestBlock}
            </View>
            {micBlock}
          </>
        )}
      </ScrollView>
      <QuietSheet
        visible={quietOpen}
        priorityNames={data.priorityNames}
        onClose={() => setQuietOpen(false)}
        onStart={until => {
          setQuietOpen(false);
          api.startQuiet(until.toISOString()).then(refresh).catch(failed);
        }}
      />
      <Sheet
        visible={endOpen}
        onClose={() => setEndOpen(false)}
        testID="quiet-end-sheet">
        <Text variant="headline">{line.text}</Text>
        <View style={styles.endAction}>
          <Button
            testID="quiet-end"
            label={strings.quiet.endNow}
            onPress={() => {
              setEndOpen(false);
              api.endQuiet().then(refresh).catch(failed);
            }}
          />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  scroll: {flexGrow: 1},
  keysBody: {marginTop: 4},
  keysNext: {marginTop: 12},
  top: {paddingTop: 24},
  time: {marginBottom: 8},
  disclosure: {flexDirection: 'row', alignItems: 'center'},
  chevronOpen: {transform: [{rotate: '90deg'}]},
  empty: {flex: 1, justifyContent: 'center', paddingVertical: 48},
  endAction: {marginTop: 16},
  quietButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBlock: {alignItems: 'center', paddingTop: 24, paddingBottom: 16},
});
