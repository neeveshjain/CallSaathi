import {fireEvent, render, screen} from '@testing-library/react-native';
import React from 'react';

// The app reads its backend address when the module loads, so it is set
// before the app is required.
process.env.EXPO_PUBLIC_API_URL = 'http://backend.test';
process.env.EXPO_PUBLIC_API_TOKEN = 'token';
process.env.EXPO_PUBLIC_AGENT_NUMBER = '02048565367';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const App: React.ComponentType = require('../src/App').default;

describe('setup on real data', () => {
  it('the development menu tells real setup from the demo one', async () => {
    globalThis.fetch = jest.fn(() => Promise.reject(new Error('offline')));
    await render(<App />);
    const tabs = await screen.findAllByText('Home');
    await fireEvent(tabs[tabs.length - 1], 'longPress');
    expect(
      await screen.findByText('Real setup, from the start (saves your name)'),
    ).toBeTruthy();
    expect(screen.getByText('Demo: onboarding')).toBeTruthy();
    expect(screen.getByTestId('dev-liveFirstRun')).toBeTruthy();
  });

  it('is reachable from the development menu and shows the steps that dial', async () => {
    globalThis.fetch = jest.fn(() => Promise.reject(new Error('offline')));
    await render(<App />);
    const tabs = await screen.findAllByText('Home');
    await fireEvent(tabs[tabs.length - 1], 'longPress');
    await fireEvent.press(await screen.findByTestId('dev-liveSetup'));
    expect(await screen.findByTestId('step-forwarding-guided')).toBeTruthy();
    expect(screen.getByText('**67*02048565367#')).toBeTruthy();
  });
});
