import {fireEvent, screen} from '@testing-library/react-native';
import React from 'react';
import {createMockClient} from '../src/api/mock';
import {Digest} from '../src/api/types';
import {DigestCard} from '../src/components/DigestCard';
import {formatTime} from '../src/lib/format';
import {strings} from '../src/strings';
import {renderScreen} from '../test-utils/render';

const player = (
  jest.requireMock('expo-audio') as {
    __mockPlayer: {replace: jest.Mock; play: jest.Mock; pause: jest.Mock};
  }
).__mockPlayer;

const digest: Digest = {
  id: 'd1',
  at: '2026-11-29T15:23:00Z',
  lines: ['2 calls.', 'Your uncle called.', 'One call declined.'],
  durationSec: 9,
  played: false,
  audio: {uri: 'http://server/v1/digest/audio?d=c2', headers: {}},
  calls: [
    {
      id: 'c2',
      at: '2026-11-29T15:23:00Z',
      who: '+91 90••• 0051',
      text: 'A loan offer. Declined.',
      tone: 'declined',
    },
    {
      id: 'c1',
      at: '2026-11-29T14:05:00Z',
      who: 'Sunita',
      text: 'Your uncle called.',
    },
  ],
};

describe('DigestCard on real data', () => {
  it('shows each call as its own entry, with who and when', async () => {
    await renderScreen(
      <DigestCard digest={digest} onPlay={jest.fn()} />,
      createMockClient('healthy', 0),
    );
    expect(screen.getByText('2 calls.')).toBeTruthy();
    expect(screen.getByTestId('digest-call-c1')).toBeTruthy();
    expect(screen.getByTestId('digest-call-c2')).toBeTruthy();
    expect(screen.getByText('Sunita')).toBeTruthy();
    expect(screen.getByText(formatTime('2026-11-29T14:05:00Z'))).toBeTruthy();
    expect(screen.getByText(formatTime('2026-11-29T15:23:00Z'))).toBeTruthy();
    // The run-together paragraph is not shown as well.
    expect(screen.queryByText('One call declined.')).toBeNull();
  });

  it('the play button plays the spoken digest and marks it heard', async () => {
    player.replace.mockClear();
    player.play.mockClear();
    const onPlay = jest.fn();
    await renderScreen(
      <DigestCard digest={digest} onPlay={onPlay} />,
      createMockClient('healthy', 0),
    );
    await fireEvent.press(screen.getByRole('button'));
    expect(player.replace).toHaveBeenCalledWith(digest.audio);
    expect(player.play).toHaveBeenCalledTimes(1);
    expect(onPlay).toHaveBeenCalledWith('d1');
  });

  it('shows that the tap was taken until the sound starts, and a second tap cancels', async () => {
    player.pause.mockClear();
    await renderScreen(
      <DigestCard digest={digest} onPlay={() => {}} />,
      createMockClient('healthy', 0),
    );
    expect(screen.queryByTestId('digest-starting')).toBeNull();
    await fireEvent.press(screen.getByRole('button'));
    expect(screen.getByTestId('digest-starting')).toBeTruthy();
    expect(screen.getByText(strings.home.starting)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button'));
    expect(screen.queryByTestId('digest-starting')).toBeNull();
    expect(player.pause).toHaveBeenCalled();
  });

  it('shows no play button when the server has no speech to play', async () => {
    await renderScreen(
      <DigestCard digest={{...digest, audio: undefined}} onPlay={jest.fn()} />,
      createMockClient('healthy', 0),
    );
    expect(screen.getByText('2 calls.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('without per-call entries it shows the lines, as the demo does', async () => {
    await renderScreen(
      <DigestCard
        digest={{...digest, calls: undefined, audio: undefined}}
        onPlay={jest.fn()}
      />,
      createMockClient('healthy', 0),
    );
    expect(screen.getByText('One call declined.')).toBeTruthy();
  });
});
