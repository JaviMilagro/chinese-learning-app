import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";

// The owner's choice. Every label such as "0.75×" is formatted from it.
export const SLOW_RATE = 0.75;

// The address of a recorded clip, from its path in the content files
// (docs/contracts/content.md, rule 6).
export const audioUrl = (path: string) => `/audio/${path}`;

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
        return REFUSALS[(error as DOMException).name] ?? "failed";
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
