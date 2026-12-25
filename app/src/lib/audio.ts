import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { CLIP_LIMIT_MS } from "./config";

// The owner's choice. Every label such as "0.75×" is formatted from it.
export const SLOW_RATE = 0.75;

// The address of a recorded clip, from its path in the content files
// (docs/contracts/content.md, rule 6).
export const audioUrl = (path: string) => `/audio/${path}`;

// Clips fetched ahead at once: the browser keeps only a few connections to one
// host, and a clip the learner taps must not wait behind a whole session.
const AHEAD_AT_ONCE = 4;
// The clips being fetched ahead, or waiting their turn.
const coming = new Map<string, Promise<void>>();
const turns: (() => void)[] = [];
let busy = 0;

async function fetchAhead(path: string) {
  if (busy < AHEAD_AT_ONCE) busy++;
  else await new Promise<void>((go) => turns.push(go));
  try {
    // A clip that never answers gives up its turn, or four would stop all others.
    const signal = AbortSignal.timeout(CLIP_LIMIT_MS);
    await (await fetch(audioUrl(path), { signal })).blob();
  } catch {
    // It is fetched when it is played.
  } finally {
    coming.delete(path);
    const next = turns.shift();
    if (next) next();
    else busy--;
  }
}

// Fetches a session's clips ahead, so that they play without a connection: the
// service worker keeps each one. Takes the paths of the content files, and does
// nothing for a learner who asked the browser to save data. Never rejects.
export async function prefetchClips(
  paths: readonly (string | null)[],
): Promise<void> {
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  const wanted = new Set(paths.filter((path) => path !== null));
  await Promise.all(
    [...wanted].map((path) => {
      const ahead = coming.get(path) ?? fetchAhead(path);
      coming.set(path, ahead);
      return ahead;
    }),
  );
}

// Told when a clip cannot be played and the device says it has no connection.
const unavailable = new Set<() => void>();
export function onClipUnavailableOffline(listener: () => void): () => void {
  unavailable.add(listener);
  return () => {
    unavailable.delete(listener);
  };
}

// "blocked": the browser refused to start sound without a tap. "failed": the file
// is missing or cannot be played, for example when it is not cached offline.
// "cancelled": stop, another clip or leaving the screen got there first.
export type PlayResult = "played" | "blocked" | "failed" | "cancelled";

const REFUSALS: Partial<Record<string, PlayResult>> = {
  NotAllowedError: "blocked",
  AbortError: "cancelled",
};

// One element for the whole app, so only one clip ever plays. `owner` is the
// useAudio() that started the current clip, and "claim" says that it changed.
let element: HTMLAudioElement | undefined;
let owner: string | null = null;
const EVENTS = ["play", "pause", "ended", "error", "claim"];

function player(): HTMLAudioElement {
  element ??= new Audio();
  return element;
}

function subscribe(listener: () => void): () => void {
  const audio = player();
  for (const event of EVENTS) audio.addEventListener(event, listener);
  return () => {
    for (const event of EVENTS) audio.removeEventListener(event, listener);
  };
}

// `playing` is true while this hook's own clip plays.
export function useAudio() {
  const id = useId();
  const playing = useSyncExternalStore(subscribe, () => {
    const audio = player();
    return owner === id && !audio.paused && !audio.ended && !audio.error;
  });
  const mounted = useRef(true);

  const play = useCallback(
    async (src: string, { rate = 1 } = {}): Promise<PlayResult> => {
      if (!mounted.current) return "cancelled";
      const audio = player();
      owner = id;
      audio.src = src;
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      audio.preservesPitch = true;
      audio.dispatchEvent(new Event("claim"));
      try {
        await audio.play();
        return "played";
      } catch (error) {
        audio.dispatchEvent(new Event("claim"));
        // play() rejects with a DOMException only.
        const result = REFUSALS[(error as DOMException).name] ?? "failed";
        if (result === "failed" && !navigator.onLine)
          for (const listener of unavailable) listener();
        return result;
      }
    },
    [id],
  );

  const stop = useCallback(() => {
    if (owner === id) player().pause();
  }, [id]);

  // A layout effect, so that it is in place before a child's effect calls play.
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop();
    };
  }, [stop]);

  return { playing, play, stop };
}
