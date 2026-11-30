import React, {useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {useApi} from '../../api/ApiProvider';
import {GroupKey, Person} from '../../api/types';
import {Chip} from '../../components/Chip';
import {ErrorCard} from '../../components/ErrorCard';
import {Icon} from '../../components/Icon';
import {ScreenHeader} from '../../components/ScreenHeader';
import {Sheet} from '../../components/Sheet';
import {Skeleton} from '../../components/Skeleton';
import {Text} from '../../components/Text';
import {useUndoBar} from '../../components/UndoBar';
import {readPhoneContacts} from '../../lib/phoneContacts';
import {useLoad} from '../../lib/useLoad';
import {strings} from '../../strings';
import {useTheme} from '../../theme/ThemeProvider';

/** How many people the "Add someone" sheet lists before asking for a name. */
const MAX_SHOWN = 30;

const allGroups: GroupKey[] = [
  'family',
  'friends',
  'work',
  'clients',
  'services',
  'everyone_else',
];

type Props = {
  onBack: () => void;
  onOpenBlocked: () => void;
  refreshToken?: number;
};

/** People (P-28): who always gets through, groups, blocked, contact scope. */
export function PeopleScreen({onBack, onOpenBlocked, refreshToken = 0}: Props) {
  const {colors, metrics, scheme} = useTheme();
  const api = useApi();
  const notify = useUndoBar();
  const fetcher = useMemo(() => {
    void refreshToken;
    return () => api.getPeople();
  }, [api, refreshToken]);
  const {state, reload, refresh} = useLoad(fetcher);
  const [menuFor, setMenuFor] = useState<Person | null>(null);
  const [groupFor, setGroupFor] = useState<Person | null>(null);
  const [importing, setImporting] = useState(false);
  // The "Add someone" sheet: everyone saved who does not yet always get
  // through, or null while the sheet is closed.
  const [candidates, setCandidates] = useState<Person[] | null>(null);
  const [search, setSearch] = useState('');

  const root = [styles.root, {backgroundColor: colors.paper}];
  const pad = {paddingHorizontal: metrics.screenPadding};
  const header = <ScreenHeader title={strings.people.title} onBack={onBack} />;
  const failed = () => notify({text: strings.actionFailed});

  if (state.phase !== 'ready') {
    return (
      <View style={root}>
        {header}
        <View style={pad}>
          {state.phase === 'error' ? (
            <ErrorCard
              testID="people-error"
              message={strings.home.loadError}
              onRetry={reload}
            />
          ) : (
            <Skeleton lines={4} />
          )}
        </View>
      </View>
    );
  }

  const data = state.data;
  const card = {
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: metrics.radiusCard,
    backgroundColor: colors.surface,
    overflow: 'hidden' as const,
  };

  const remove = (person: Person) => {
    api
      .removePriority(person.id)
      .then(() => {
        refresh();
        notify({
          text: strings.people.removed(person.name),
          onUndo: () => {
            api.restorePriority(person.id).then(refresh).catch(failed);
          },
        });
      })
      .catch(failed);
  };
  const block = (person: Person) => {
    api
      .blockPerson(person.id)
      .then(() => {
        refresh();
        notify({text: strings.people.blockedDone(person.name)});
      })
      .catch(failed);
  };
  const setGroup = (person: Person, group: GroupKey) => {
    setGroupFor(null);
    api
      .setPersonGroup(person.id, group)
      .then(() => {
        refresh();
        notify({
          text: strings.people.grouped(
            person.name,
            strings.people.group[group],
          ),
        });
      })
      .catch(failed);
  };

  const openAdd = () => {
    setSearch('');
    api
      .getAllPeople()
      .then(all => setCandidates(all.filter(p => !p.priority)))
      .catch(failed);
  };
  const add = (person: Person) => {
    setCandidates(null);
    api
      .restorePriority(person.id)
      .then(() => {
        refresh();
        notify({text: strings.people.added(person.name)});
      })
      .catch(failed);
  };
  const wanted = search.trim().toLowerCase();
  const matches = (candidates ?? []).filter(p =>
    p.name.toLowerCase().includes(wanted),
  );
  const shown = matches.slice(0, MAX_SHOWN);

  // Reads the phone's address book (the system asks first) and saves the
  // names and numbers, so a caller who is in it is shown by name.
  const importContacts = async () => {
    setImporting(true);
    try {
      const found = await readPhoneContacts();
      if (found.status !== 'ok') {
        notify({text: strings.people.importDenied});
      } else if (found.contacts.length === 0) {
        notify({text: strings.people.importNone});
      } else {
        const done = await api.importContacts(found.contacts);
        refresh();
        notify({text: strings.people.imported(done.added, done.updated)});
      }
    } catch {
      notify({text: strings.people.importFailed});
    } finally {
      setImporting(false);
    }
  };

  const menuItems: {
    label: string;
    danger?: boolean;
    run: (p: Person) => void;
  }[] = [
    {label: strings.people.menu.addToGroup, run: setGroupFor},
    {label: strings.people.menu.remove, run: remove},
    {label: strings.people.menu.block, danger: true, run: block},
  ];

  return (
    <View style={root}>
      {header}
      <ScrollView contentContainerStyle={[pad, styles.list]}>
        {data.scope === 'none' ? (
          <View
            testID="people-not-shared"
            style={[
              styles.notice,
              {
                padding: metrics.cardPadding,
                borderRadius: metrics.radiusCard,
                backgroundColor: colors.attentionWash,
              },
            ]}>
            <Icon name="alert" size={20} color="attention" />
            <Text variant="body" style={styles.noticeText}>
              {strings.people.scope.none}
            </Text>
          </View>
        ) : null}

        <Text variant="label" color="inkMuted" accessibilityRole="header">
          {strings.people.always(data.priority.length)}
        </Text>
        {data.priority.length === 0 ? (
          <Text
            testID="people-empty"
            variant="bodyLarge"
            color="inkMuted"
            style={styles.emptyLine}>
            {strings.people.empty}
          </Text>
        ) : (
          <View style={[card, styles.block]}>
            {data.priority.map((person, i) => {
              const lines: string[] = [strings.people.everyMode];
              if (person.numberCount > 1) {
                lines.push(strings.people.numbers(person.numberCount));
              }
              return (
                <Pressable
                  key={person.id}
                  testID={`person-${person.id}`}
                  accessibilityRole="button"
                  accessibilityHint={strings.detail.more}
                  onLongPress={() => setMenuFor(person)}
                  style={[
                    styles.person,
                    {
                      paddingHorizontal: metrics.cardPadding,
                      borderTopWidth: i === 0 ? 0 : 1,
                      borderTopColor: colors.hairline,
                    },
                  ]}>
                  <View
                    style={[
                      styles.initial,
                      {backgroundColor: colors.accentWash},
                    ]}>
                    <Text variant="bodyLarge" weight="600" color="accent">
                      {person.name.charAt(0)}
                    </Text>
                  </View>
                  <View style={styles.personText}>
                    <View style={styles.row}>
                      <Text variant="bodyLarge" style={styles.flex}>
                        {person.name}
                      </Text>
                      {person.relationship ? (
                        <Text variant="caption" color="inkMuted">
                          {person.relationship}
                        </Text>
                      ) : null}
                    </View>
                    <Text variant="caption" color="inkMuted">
                      {lines.join(' · ')}
                    </Text>
                    {person.optedOut ? (
                      <View style={styles.chip}>
                        <Chip label={strings.people.optedOut} />
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <Pressable
          testID="people-add"
          accessibilityRole="button"
          onPress={openAdd}
          style={[styles.row, styles.addRow]}>
          <Icon name="plus" size={20} color="accent" />
          <Text
            variant="bodyLarge"
            weight="500"
            color="accent"
            style={styles.addText}>
            {strings.people.add}
          </Text>
        </Pressable>

        {data.groups.length > 0 ? (
          <View style={styles.section}>
            <Text variant="label" color="inkMuted" accessibilityRole="header">
              {strings.people.groups}
            </Text>
            <View style={styles.chips}>
              {data.groups.map(g => (
                <View
                  key={g.key}
                  style={[
                    styles.groupChip,
                    {
                      borderColor: colors.hairline,
                      backgroundColor: colors.surface,
                    },
                  ]}>
                  <Text variant="label" tabular>
                    {`${strings.people.group[g.key]} ${g.count}`}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {Platform.OS === 'web' ? null : (
          <Pressable
            testID="people-import"
            accessibilityRole="button"
            accessibilityState={{busy: importing, disabled: importing}}
            disabled={importing}
            onPress={importContacts}
            style={[
              card,
              styles.row,
              styles.section,
              styles.importRow,
              {paddingHorizontal: metrics.cardPadding},
            ]}>
            <View style={styles.flex}>
              <Text variant="bodyLarge" weight="500" color="accent">
                {importing
                  ? strings.people.importing
                  : strings.people.importTitle}
              </Text>
              <Text variant="caption" color="inkMuted">
                {strings.people.importBody}
              </Text>
            </View>
            {importing ? (
              <ActivityIndicator
                testID="people-importing"
                size="small"
                color={colors.accent}
              />
            ) : (
              <Icon name="chevron" size={20} color="accent" />
            )}
          </Pressable>
        )}

        <Pressable
          testID="people-blocked"
          accessibilityRole="button"
          onPress={onOpenBlocked}
          style={[styles.row, styles.section, styles.blockedRow]}>
          <Text variant="bodyLarge" style={styles.flex}>
            {strings.people.blocked(data.blockedCount)}
          </Text>
          <Icon name="chevron" size={20} color="inkMuted" />
        </Pressable>

        {data.scope !== 'none' ? (
          <View
            testID="people-scope"
            style={[
              styles.scope,
              {
                borderRadius: metrics.radiusControl,
                backgroundColor: colors.surfaceSunken,
                borderColor: colors.hairline,
                borderWidth: scheme === 'dark' ? 1 : 0,
              },
            ]}>
            <Text variant="body" color="inkMuted" style={styles.flex}>
              {strings.people.scope[data.scope]}
            </Text>
            <Text
              variant="body"
              weight="500"
              color="accent"
              accessibilityRole="link"
              onPress={() =>
                notify({text: strings.notBuilt(strings.people.change)})
              }>
              {strings.people.change}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <Sheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        testID="person-menu">
        {menuFor
          ? menuItems.map(item => (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={() => {
                  const person = menuFor;
                  setMenuFor(null);
                  item.run(person);
                }}
                style={[styles.row, styles.menuRow]}>
                <Text
                  variant="bodyLarge"
                  color={item.danger ? 'danger' : 'ink'}>
                  {item.label}
                </Text>
              </Pressable>
            ))
          : null}
      </Sheet>
      <Sheet
        visible={candidates !== null}
        onClose={() => setCandidates(null)}
        testID="people-add-sheet">
        <Text variant="headline">{strings.people.addTitle}</Text>
        <Text variant="body" color="inkMuted" style={styles.addBody}>
          {strings.people.addBody}
        </Text>
        {candidates && candidates.length === 0 ? (
          <Text testID="people-add-none" variant="bodyLarge" color="inkMuted">
            {strings.people.addNone}
          </Text>
        ) : (
          <>
            <TextInput
              testID="people-add-search"
              accessibilityLabel={strings.people.addSearch}
              placeholder={strings.people.addSearch}
              placeholderTextColor={colors.inkFaint}
              value={search}
              onChangeText={setSearch}
              autoCapitalize="words"
              autoCorrect={false}
              style={[
                styles.search,
                {
                  color: colors.ink,
                  borderColor: colors.hairline,
                  borderRadius: metrics.radiusControl,
                  backgroundColor: colors.surfaceSunken,
                },
              ]}
            />
            {shown.map(person => (
              <Pressable
                key={person.id}
                testID={`add-${person.id}`}
                accessibilityRole="button"
                onPress={() => add(person)}
                style={[styles.row, styles.menuRow]}>
                <Text variant="bodyLarge" style={styles.flex}>
                  {person.name}
                </Text>
                {person.relationship ? (
                  <Text variant="caption" color="inkMuted">
                    {person.relationship}
                  </Text>
                ) : null}
              </Pressable>
            ))}
            {matches.length === 0 ? (
              <Text variant="body" color="inkMuted" style={styles.addBody}>
                {strings.people.addNoMatch}
              </Text>
            ) : null}
            {matches.length > shown.length ? (
              <Text variant="caption" color="inkMuted" style={styles.addBody}>
                {strings.people.addMore(matches.length - shown.length)}
              </Text>
            ) : null}
          </>
        )}
      </Sheet>
      <Sheet
        visible={!!groupFor}
        onClose={() => setGroupFor(null)}
        testID="group-picker">
        {groupFor ? (
          <>
            <Text variant="headline">{strings.people.menu.addToGroup}</Text>
            {allGroups.map(g => (
              <Pressable
                key={g}
                testID={`group-${g}`}
                accessibilityRole="radio"
                accessibilityState={{selected: groupFor.group === g}}
                onPress={() => setGroup(groupFor, g)}
                style={[styles.row, styles.menuRow]}>
                <Text variant="bodyLarge" style={styles.flex}>
                  {strings.people.group[g]}
                </Text>
                {groupFor.group === g ? (
                  <Icon name="check" color="accent" />
                ) : null}
              </Pressable>
            ))}
          </>
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  row: {flexDirection: 'row', alignItems: 'center'},
  list: {paddingTop: 8, paddingBottom: 96},
  block: {marginTop: 8},
  section: {marginTop: 24},
  notice: {flexDirection: 'row', alignItems: 'center', marginBottom: 24},
  noticeText: {flex: 1, marginLeft: 12},
  emptyLine: {marginTop: 12},
  person: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  initial: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personText: {flex: 1, marginLeft: 12},
  chip: {marginTop: 6},
  chips: {flexDirection: 'row', flexWrap: 'wrap', marginTop: 8},
  groupChip: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginRight: 8,
    marginBottom: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  blockedRow: {minHeight: 56},
  importRow: {minHeight: 72, paddingVertical: 12},
  addRow: {minHeight: 48, marginTop: 4},
  addText: {marginLeft: 8},
  addBody: {marginTop: 4, marginBottom: 12},
  search: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 4,
    fontSize: 16,
  },
  scope: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 24,
  },
  menuRow: {minHeight: 56},
});
