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

// The phone's address book: allowed, with three rows, one unusable.
jest.mock('expo-contacts', () => ({
  ContactField: {
    GIVEN_NAME: 'givenName',
    FAMILY_NAME: 'familyName',
    FULL_NAME: 'fullName',
    COMPANY: 'company',
    PHONES: 'phones',
  },
  getPermissionsAsync: jest.fn(async () => ({
    granted: false,
    canAskAgain: true,
  })),
  requestPermissionsAsync: jest.fn(async () => ({
    granted: true,
    canAskAgain: true,
  })),
  Contact: {
    getAllDetails: jest.fn(async () => [
      {
        givenName: 'Sanjay',
        familyName: 'Gupta',
        phones: [{number: '+91 90000 12345'}, {number: '+91 90000 12345'}],
      },
      {company: 'City Couriers', phones: [{number: '020 4000 1234'}]},
      {givenName: 'No Number', phones: []},
    ]),
  },
}));
