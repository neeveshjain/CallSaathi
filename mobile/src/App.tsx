import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import {StatusBar} from 'expo-status-bar';
import {useFonts} from 'expo-font';
import React, {useEffect, useMemo, useState} from 'react';
import {Linking, Platform, Pressable} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ApiProvider} from './api/ApiProvider';
import {AudioProvider} from './components/AudioProvider';
import {Sheet} from './components/Sheet';
import {Text} from './components/Text';
import {UndoProvider} from './components/UndoBar';
import {VoiceProvider} from './components/VoiceProvider';
import {GuardianAlertHost} from './screens/family/GuardianAlert';
import {IncomingHost} from './screens/live/IncomingHost';
import {OnboardingFlow} from './screens/onboarding/OnboardingFlow';
import {SeniorApp} from './screens/senior/SeniorApp';
import {fontAssets} from './theme/fonts';
import {
  Scenario,
  createMockClient,
  isOnboarding,
  isSenior,
  scenarios,
} from './api/mock';
import {createRestClient, restConfigFromEnv} from './api/rest';
import {ApiClient} from './api/types';
import {SessionContext} from './lib/session';
import {iosSettingsLinks} from './lib/wifiCalling';
import {RootTabs} from './navigation/RootTabs';
import {CallWatcher} from './notifications/CallWatcher';
import {sampleNotifications} from './notifications/content';
import {setupNotifications, showNotification} from './notifications/system';
import {ThemeProvider, useTheme} from './theme/ThemeProvider';

/**
 * 'live' is the real backend and 'liveSetup' is setup on the real backend
 * (the forwarding steps that really dial); every other name is a mock demo
 * state.
 */
type Source = 'live' | 'liveSetup' | 'liveFirstRun' | Scenario;

/**
 * The names that run on the real backend. `liveSetup` (development menu)
 * opens setup at the forwarding step; `liveFirstRun` is setup from the
 * start, shown when the server says setup was never finished.
 */
const isLive = (s: Source) =>
  s === 'live' || s === 'liveSetup' || s === 'liveFirstRun';
type DevMenu = {
  scenario: Source;
  pick: (s: Source) => void;
  live: boolean;
};

/**
 * The development menu's name for a source. On the real backend, the
 * entries that only show demo data say so: what is typed in them (a name
 * in setup, a rule) is not saved anywhere.
 */
export function devLabel(s: Source, live: boolean): string {
  switch (s) {
    case 'live':
      return 'Real data';
    case 'liveFirstRun':
      return 'Real setup, from the start (saves your name)';
    case 'liveSetup':
      return 'Real setup, from forwarding';
    default:
      return live ? `Demo: ${s}` : s;
  }
}

type ShellProps = {
  dev?: DevMenu;
  /** Show setup instead of the tabs. */
  onboarding?: {onDone: () => void};
  /** Show the senior's three-button app instead of the tabs. */
  senior?: boolean;
};

function Shell({dev, onboarding, senior}: ShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const onHomeLongPress = dev ? () => setMenuOpen(true) : undefined;
  const {colors, scheme} = useTheme();
  const navTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.paper,
        card: colors.surface,
        border: colors.hairline,
        primary: colors.accent,
        text: colors.ink,
      },
    };
  }, [colors, scheme]);
  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <UndoProvider bottomOffset={onboarding || senior ? 0 : 56}>
        {onboarding ? (
          <OnboardingFlow onDone={onboarding.onDone} />
        ) : senior ? (
          <SeniorApp />
        ) : (
          <VoiceProvider>
            <RootTabs onHomeLongPress={onHomeLongPress} />
            <IncomingHost />
            <GuardianAlertHost />
          </VoiceProvider>
        )}
      </UndoProvider>
      {dev ? (
        <Sheet
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          testID="dev-menu">
          <Text variant="label" color="inkMuted">
            Demo state (development only)
          </Text>
          <Pressable
            testID="dev-notifications"
            accessibilityRole="button"
            onPress={() => {
              setMenuOpen(false);
              setupNotifications()
                .then(async ok => {
                  if (ok) {
                    for (const n of sampleNotifications()) {
                      await showNotification(n);
                    }
                  }
                })
                .catch(() => {});
            }}
            style={{minHeight: 44, justifyContent: 'center'}}>
            <Text variant="bodyLarge" color="accent">
              Send sample notifications
            </Text>
          </Pressable>
          {Platform.OS === 'ios'
            ? iosSettingsLinks.map((link, i) => (
                // To find which address lands on Mobile Service on this iOS version.
                <Pressable
                  key={link}
                  testID={`dev-link-${i}`}
                  accessibilityRole="button"
                  onPress={() => {
                    Linking.openURL(link).catch(() => {});
                  }}
                  style={{minHeight: 44, justifyContent: 'center'}}>
                  <Text variant="body" color="accent">
                    {`Settings link ${i + 1}: ${link}`}
                  </Text>
                </Pressable>
              ))
            : null}
          {(dev.live
            ? (['live', 'liveFirstRun', 'liveSetup', ...scenarios] as Source[])
            : scenarios
          ).map(s => (
            <Pressable
              key={s}
              testID={`dev-${s}`}
              accessibilityRole="button"
              onPress={() => {
                setMenuOpen(false);
                dev.pick(s);
              }}
              style={{minHeight: 44, justifyContent: 'center'}}>
              <Text
                variant="bodyLarge"
                color={s === dev.scenario ? 'accent' : 'ink'}>
                {devLabel(s, dev.live)}
              </Text>
            </Pressable>
          ))}
        </Sheet>
      ) : null}
    </NavigationContainer>
  );
}

type Props = {
  /** Injected in tests. The app uses the mock client until app-api exists. */
  client?: ApiClient;
  /** Injected in tests: show setup instead of the tabs. */
  onboarding?: {onDone: () => void};
  /** Injected in tests: show the senior's app. */
  senior?: boolean;
};

export default function App({client, onboarding, senior}: Props) {
  const [fontsReady] = useFonts(fontAssets);
  // With mobile/.env pointing at the backend the app starts on real data;
  // otherwise, and whenever a demo state is picked, it runs on the mock.
  const rest = useMemo(() => (client ? null : restConfigFromEnv()), [client]);
  const [scenario, setScenario] = useState<Source>(rest ? 'live' : 'healthy');

  // Development only: long-press the Home tab to pick a demo state
  // (healthy, first run, broken forwarding, ...) served by the mock client.
  // A release build can opt in with EXPO_PUBLIC_DEMO_MENU=1, for demo APKs.
  const dev: DevMenu | undefined =
    (__DEV__ || process.env.EXPO_PUBLIC_DEMO_MENU === '1') && !client
      ? {scenario, pick: setScenario, live: !!rest}
      : undefined;

  const api = useMemo(() => {
    if (client) {
      return client;
    }
    if (isLive(scenario) && rest) {
      return createRestClient({
        ...rest,
        // From the development menu, setup on real data opens at the
        // forwarding step, the part that needs a real phone.
        fallback: createMockClient(
          scenario === 'liveSetup'
            ? 'onboardingResume'
            : scenario === 'liveFirstRun'
              ? 'onboarding'
              : 'firstRun',
        ),
      });
    }
    return createMockClient(isLive(scenario) ? 'healthy' : scenario);
  }, [client, rest, scenario]);

  // On real data, an account that never finished setup starts in setup.
  useEffect(() => {
    if (scenario !== 'live' || !api.needsSetup) {
      return;
    }
    let cancelled = false;
    api
      .needsSetup()
      .then(needed => {
        if (needed && !cancelled) {
          setScenario('liveFirstRun');
        }
      })
      // The server is unreachable: Home shows its own error state.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [api, scenario]);

  // Deleting the account returns to setup.
  const session = useMemo(
    () => ({
      onAccountDeleted: () => {
        if (!client) {
          setScenario(isLive(scenario) ? 'liveFirstRun' : 'onboarding');
        }
      },
    }),
    [client, scenario],
  );
  const inLiveSetup = scenario === 'liveSetup' || scenario === 'liveFirstRun';
  const seniorMode = senior ?? (!client && isSenior(scenario));

  if (!fontsReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider scale={seniorMode ? 'senior' : 'default'}>
        <ApiProvider client={api}>
          <SessionContext.Provider value={session}>
            <AudioProvider>
              {inLiveSetup ? null : <CallWatcher />}
              <Shell
                dev={dev}
                senior={seniorMode}
                onboarding={
                  !client && inLiveSetup
                    ? {onDone: () => setScenario('live')}
                    : !client && isOnboarding(scenario)
                      ? {onDone: () => setScenario('firstRun')}
                      : onboarding
                }
              />
            </AudioProvider>
          </SessionContext.Provider>
        </ApiProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
