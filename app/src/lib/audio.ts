import { useCallback, useEffect, useId, useSyncExternalStore } from "react";

// The owner's choice. Every label such as "0.75×" is formatted from it.
export const SLOW_RATE = 0.75;

// One element for the whole app, so only one clip ever plays. `owner` is the
// useAudio() that started the current clip.
let element: HTMLAudioElement | undefined;
let owner: string | null = null;
const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) listener();
};

function player(): HTMLAudioElement {
  if (!element) {
    element = new Audio();
    for (const event of ["play", "pause", "ended", "error"])
      element.addEventListener(event, notify);
  }
  return element;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// `playing` is true while this hook's own clip plays. `play` resolves to false
// when the clip cannot be played, for example when it is not cached offline.
export function useAudio() {
  const id = useId();
  const playing = useSyncExternalStore(subscribe, () => {
    const audio = player();
    return owner === id && !audio.paused && !audio.ended && !audio.error;
  });

  const play = useCallback(
    async (src: string, { rate = 1 } = {}): Promise<boolean> => {
      const audio = player();
      owner = id;
      audio.src = src;
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      audio.preservesPitch = true;
      notify();
      try {
        await audio.play();
        return true;
      } catch (error) {
        notify();
        // Another clip took over before this one started.
        return error instanceof DOMException && error.name === "AbortError";
      }
    },
    [id],
  );

  const stop = useCallback(() => {
    if (owner === id) player().pause();
  }, [id]);

  useEffect(() => stop, [stop]);

  return { playing, play, stop };
}
