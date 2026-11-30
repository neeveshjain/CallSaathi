import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {Platform} from 'react-native';
import {AudioRef} from '../api/types';

type Playback = {
  currentId: string | null;
  playing: boolean;
  /** Seconds into the current recording. */
  position: number;
  /** Length of the current recording in seconds, 0 until known. */
  length: number;
  toggle: (id: string, audio: AudioRef) => void;
};

const AudioContext = createContext<Playback>({
  currentId: null,
  playing: false,
  position: 0,
  length: 0,
  toggle: () => {},
});

type Guarded = {uri: string; headers: Record<string, string>};

/**
 * A browser's audio element cannot send the app's token with its request,
 * so there a recording behind the token is fetched first and played from
 * memory. A phone's player sends the headers itself.
 */
function needsFetching(audio: AudioRef): audio is Guarded {
  return (
    Platform.OS === 'web' &&
    typeof audio === 'object' &&
    audio.headers !== undefined
  );
}

async function fetchAsObjectUrl(audio: Guarded): Promise<string> {
  const res = await fetch(audio.uri, {headers: audio.headers});
  if (!res.ok) {
    throw new Error(`audio failed with ${res.status}`);
  }
  return URL.createObjectURL(await res.blob());
}

/**
 * One shared player for the whole app, so a list of calls does not hold a
 * native player per row and two recordings never play at once.
 */
export function AudioProvider({children}: {children: React.ReactNode}) {
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [currentId, setCurrentId] = useState<string | null>(null);

  // An iPhone with its ring switch on silent plays nothing unless the app
  // says its sound is something the user asked to hear. It is: every
  // sound here follows a tap on a play button.
  useEffect(() => {
    setAudioModeAsync({playsInSilentMode: true}).catch(() => {});
  }, []);

  const toggle = useCallback(
    (id: string, audio: AudioRef) => {
      if (id !== currentId) {
        setCurrentId(id);
        if (needsFetching(audio)) {
          fetchAsObjectUrl(audio)
            .then(url => {
              player.replace(url);
              player.play();
            })
            // Nothing to play: the button goes back to "play".
            .catch(() => setCurrentId(null));
          return;
        }
        player.replace(audio);
        player.play();
      } else if (status.playing) {
        player.pause();
      } else {
        if (status.duration > 0 && status.currentTime >= status.duration) {
          player.seekTo(0);
        }
        player.play();
      }
    },
    [currentId, player, status.currentTime, status.duration, status.playing],
  );

  const value = useMemo(
    () => ({
      currentId,
      playing: status.playing,
      position: status.currentTime,
      length: status.duration,
      toggle,
    }),
    [currentId, status.playing, status.currentTime, status.duration, toggle],
  );
  return (
    <AudioContext.Provider value={value}>{children}</AudioContext.Provider>
  );
}

/** Plays or pauses a recording by id, for callers that do not show progress. */
export function useAudioToggle() {
  return useContext(AudioContext).toggle;
}

/** Playback state for one recording, identified by `id`. */
export function usePlayback(id: string, audio?: AudioRef) {
  const ctx = useContext(AudioContext);
  const mine = ctx.currentId === id;
  return {
    available: audio !== undefined,
    playing: mine && ctx.playing,
    position: mine ? ctx.position : 0,
    length: mine ? ctx.length : 0,
    toggle: () => {
      if (audio !== undefined) {
        ctx.toggle(id, audio);
      }
    },
  };
}
