/* eslint-env jest */
import mockSafeAreaContext from 'react-native-safe-area-context/jest/mock';

jest.mock('react-native-safe-area-context', () => mockSafeAreaContext);

jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
  isLoaded: () => true,
  loadAsync: () => Promise.resolve(),
}));

// One fake player, exposed so tests can assert on what was played.
jest.mock('expo-audio', () => {
  const mockPlayer = {
    replace: jest.fn(),
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn(),
  };
  return {
    __mockPlayer: mockPlayer,
    setAudioModeAsync: jest.fn(async () => {}),
    useAudioPlayer: () => mockPlayer,
    useAudioPlayerStatus: () => ({playing: false, currentTime: 0, duration: 0}),
  };
});

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(() => Promise.resolve(true)),
}));
