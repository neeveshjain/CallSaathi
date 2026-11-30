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
  useRef,
  useState,
} from 'react';
import {Platform} from 'react-native';
import {AudioRef} from '../api/types';

type Playback = {
  currentId: string | null;
  playing: boolean;
  /** Play was pressed and the sound has not started yet. */
  starting: boolean;
  /** Seconds into the current recording. */
  position: number;
  /** Length of the current recording in seconds, 0 until known. */
  length: number;
  toggle: (id: string, audio: AudioRef) => void;
};

const AudioContext = createContext<Playback>({
  currentId: null,
  playing: false,
  starting: false,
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

/** How long a button may show "starting" before it gives up. */
const START_LIMIT_MS = 20000;

/**
 * One shared player for the whole app, so a list of calls does not hold a
 * native player per row and two recordings never play at once.
 */
export function AudioProvider({children}: {children: React.ReactNode}) {
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [currentId, setCurrentId] = useState<string | null>(null);
  // A spoken summary is made by the server when it is asked for, so sound
  // can start seconds after the tap. Until it does, the button shows that
  // the tap was taken.
  const [starting, setStarting] = useState(false);
  // Counts play requests, so a recording that arrives after the user
  // cancelled or chose another one is not played.
  const request = useRef(0);

  // An iPhone with its ring switch on silent plays nothing unless the app
  // says its sound is something the user asked to hear. It is: every
  // sound here follows a tap on a play button.
  useEffect(() => {
    setAudioModeAsync({playsInSilentMode: true}).catch(() => {});
  }, []);

  // Sound has begun: the wait is over. (Set while rendering, which React
  // allows for state derived from other state.)
  if (starting && status.playing) {
    setStarting(false);
  }
  useEffect(() => {
    if (!starting) {
      return;
    }
    const timer = setTimeout(() => setStarting(false), START_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [starting, currentId]);

  const toggle = useCallback(
    (id: string, audio: AudioRef) => {
      const mine = ++request.current;
      if (id !== currentId) {
        setCurrentId(id);
        setStarting(true);
        if (needsFetching(audio)) {
          fetchAsObjectUrl(audio)
            .then(url => {
              if (request.current === mine) {
                player.replace(url);
                player.play();
              }
            })
            // Nothing to play: the button goes back to "play".
            .catch(() => {
              if (request.current === mine) {
                setCurrentId(null);
                setStarting(false);
              }
            });
          return;
        }
        player.replace(audio);
        player.play();
      } else if (status.playing) {
        player.pause();
      } else if (starting) {
        // A second tap while it is still starting cancels it.
        player.pause();
        setStarting(false);
        setCurrentId(null);
      } else {
        setStarting(true);
        if (status.duration > 0 && status.currentTime >= status.duration) {
          player.seekTo(0);
        }
        player.play();
      }
    },
    [
      currentId,
      player,
      starting,
      status.currentTime,
      status.duration,
      status.playing,
    ],
  );

  const value = useMemo(
    () => ({
      currentId,
      playing: status.playing,
      starting: starting && !status.playing,
      position: status.currentTime,
      length: status.duration,
      toggle,
    }),
    [
      currentId,
      starting,
      status.playing,
      status.currentTime,
      status.duration,
      toggle,
    ],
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
    starting: mine && ctx.starting,
    position: mine ? ctx.position : 0,
    length: mine ? ctx.length : 0,
    toggle: () => {
      if (audio !== undefined) {
        ctx.toggle(id, audio);
      }
    },
  };
}
