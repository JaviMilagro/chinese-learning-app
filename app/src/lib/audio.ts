import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { CLIP_LIMIT_MS } from "./config";
import type { ExamAudio } from "./content-types";

// The owner's choice. Every label such as "0.75×" is formatted from it.
export const SLOW_RATE = 0.75;

// The address of a recorded clip, from its path in the content files
// (docs/contracts/content.md, rule 6).
export const audioUrl = (path: string) => `/audio/${path}`;

// The recordings of a mock question in the order they play, each with what its
// button calls it: one that two questions may share, then the question's own.
export const recordingsOf = (
  shared: ExamAudio | null | undefined,
  own: ExamAudio | undefined,
) =>
  [
    { audio: shared, label: "the recording" },
    { audio: own, label: "the question" },
  ].flatMap(({ audio, label }) => (audio ? [{ ...audio, label }] : []));

// Files fetched ahead at once: the browser keeps only a few connections to one
// host, and a clip the learner taps must not wait behind a whole session.
export const AT_ONCE = 4;

// Fetches a file to its end, or the service worker does not keep it. One that
// never answers is given up: at once four such would stop all others.
export async function fetchWhole(url: string) {
  const signal = AbortSignal.timeout(CLIP_LIMIT_MS);
  const response = await fetch(url, { signal });
  return { response, body: await response.blob() };
}
// The files being fetched ahead, or waiting their turn.
const coming = new Map<string, Promise<void>>();
const turns: (() => void)[] = [];
let busy = 0;

async function fetchAhead(url: string) {
  if (busy < AT_ONCE) busy++;
  else await new Promise<void>((go) => turns.push(go));
  try {
    await fetchWhole(url);
  } catch {
    // It is fetched when it is needed.
  } finally {
    coming.delete(url);
    const next = turns.shift();
    if (next) next();
    else busy--;
  }
}

// Fetches files ahead, so that they are there without a connection: the service
// worker keeps each one. Does nothing for a learner who asked the browser to save
// data. Never rejects.
export async function prefetchFiles(urls: readonly string[]): Promise<void> {
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  await Promise.all(
    [...new Set(urls)].map((url) => {
      const ahead = coming.get(url) ?? fetchAhead(url);
      coming.set(url, ahead);
      return ahead;
    }),
  );
}

// A session's clips, by the paths of the content files.
export const prefetchClips = (paths: readonly (string | null)[]) =>
  prefetchFiles(paths.flatMap((path) => (path ? [audioUrl(path)] : [])));

// Told when a clip cannot be played and the device says it has no connection.
const unavailable = new Set<() => void>();
export function onClipUnavailableOffline(listener: () => void): () => void {
  unavailable.add(listener);
  return () => {
    unavailable.delete(listener);
  };
}

// A clip that was not to be had.
function tellIfOffline() {
  if (!navigator.onLine) for (const listener of unavailable) listener();
}

// "blocked": the browser refused to start sound without a tap. "failed": the file
// is missing or cannot be played, for example when it is not cached offline.
// "cancelled": stop, another clip or leaving the screen got there first, or
// resume() had nothing to go on with.
export type PlayResult = "played" | "blocked" | "failed" | "cancelled";

const REFUSALS: Partial<Record<string, PlayResult>> = {
  NotAllowedError: "blocked",
  AbortError: "cancelled",
};

// One element for the whole app, so only one clip ever plays. `owner` is the
// useAudio() that started the current clip, and "claim" says that it changed.
let element: HTMLAudioElement | undefined;
let owner: string | null = null;
let asked = "";
// The clip has begun to sound and nobody here stopped it since.
let sounding = false;
// Its sound is held until more of the file arrives.
let stalled = false;
// Seconds into the clip, as of the element's last event. The hooks read this and
// never the element: in WebKit its time moves between two reads of one render,
// which React cannot settle, and the screen crashes.
let at = 0;
const EVENTS = [
  ...["play", "pause", "ended", "error", "claim", "timeupdate"],
  ...["waiting", "playing", "canplay"],
];

// Added first, so they have run by the time a hook reads.
function follow(audio: HTMLAudioElement) {
  for (const event of EVENTS)
    audio.addEventListener(event, () => {
      at = audio.currentTime;
    });
  audio.addEventListener("waiting", () => {
    stalled = true;
  });
  for (const event of ["playing", "canplay", "pause", "ended", "error"])
    audio.addEventListener(event, () => {
      stalled = false;
    });
}

function player(): HTMLAudioElement {
  if (!element) {
    element = new Audio();
    follow(element);
  }
  return element;
}

// The element has one listener for all of them. A listener is compared with all
// those added before it, so one for each button of a long list takes seconds.
const readers = new Set<() => void>();
const tell = () => {
  for (const read of readers) read();
};

// Exported for its test: a hook reads through it.
export function subscribe(listener: () => void): () => void {
  const audio = player();
  if (readers.size === 0)
    for (const event of EVENTS) audio.addEventListener(event, tell);
  readers.add(listener);
  return () => {
    readers.delete(listener);
    if (readers.size === 0)
      for (const event of EVENTS) audio.removeEventListener(event, tell);
  };
}

// A second of a clip the element can be given: it throws on what is no number.
const within = (second: number) =>
  Number.isFinite(second) ? Math.max(0, second) : 0;

function setSpeed(audio: HTMLAudioElement, rate: number) {
  // The default too: loading a clip puts the speed back to it.
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
}

async function start(audio: HTMLAudioElement): Promise<PlayResult> {
  try {
    await audio.play();
    sounding = true;
    return "played";
  } catch (error) {
    audio.dispatchEvent(new Event("claim"));
    // play() rejects with a DOMException only.
    const result = REFUSALS[(error as DOMException).name] ?? "failed";
    if (result === "failed") tellIfOffline();
    return result;
  }
}

// Where this hook's own clip is. "idle": it has none, because it has not played
// one, another took its place, the file could not be played or the screen shows
// another by now.
export type AudioState = "idle" | "playing" | "paused" | "ended";

// `shown`: the address of the clip the screen is about, where that can change
// under the hook. What it played of another is then no longer its own. Only for
// a hook that plays that one address, spelled as play() gets it: any other
// sounds but reads as "idle".
export function useAudio(shown?: string) {
  const id = useId();
  const own = useCallback(
    () => owner === id && (shown === undefined || shown === asked),
    [id, shown],
  );
  const state = useSyncExternalStore(subscribe, (): AudioState => {
    const audio = player();
    if (!own() || audio.error) return "idle";
    if (audio.ended) return "ended";
    return audio.paused ? "paused" : "playing";
  });
  // Seconds into the clip, told a few times a second while it plays.
  const position = useSyncExternalStore(subscribe, () =>
    own() && !player().error ? at : 0,
  );
  // Whether the file of this hook's clip broke after it had begun to sound. One
  // that would not start is told by play().
  const broken = useSyncExternalStore(
    subscribe,
    () => own() && sounding && player().error !== null,
  );
  useEffect(() => {
    if (broken) tellIfOffline();
  }, [broken]);
  const waiting = useSyncExternalStore(subscribe, () => own() && stalled);
  // Nor does the old one sound on.
  useEffect(() => {
    if (owner === id && !own()) player().pause();
  }, [id, own]);
  const mounted = useRef(true);

  // `from`: the second of the clip to start at.
  const play = useCallback(
    (src: string, { rate = 1, from = 0 } = {}): Promise<PlayResult> => {
      if (!mounted.current) return Promise.resolve("cancelled");
      const audio = player();
      owner = id;
      asked = src;
      sounding = stalled = false;
      audio.src = src;
      // Set before the file has arrived, it is where the clip will start.
      audio.currentTime = within(from);
      setSpeed(audio, rate);
      audio.preservesPitch = true;
      audio.dispatchEvent(new Event("claim"));
      return start(audio);
    },
    [id],
  );

  // A pause: resume() goes on from there.
  const stop = useCallback(() => {
    if (owner !== id) return;
    sounding = false;
    player().pause();
    // A broken element says nothing when paused.
    player().dispatchEvent(new Event("claim"));
  }, [id]);

  // Goes on from where a paused clip is. There is nothing to go on with once it
  // has ended or failed: "cancelled".
  const resume = useCallback((): Promise<PlayResult> => {
    const audio = player();
    if (!mounted.current || !own() || audio.ended || audio.error)
      return Promise.resolve("cancelled");
    return start(audio);
  }, [own]);

  // Moves this hook's clip to a second of it, without playing or pausing.
  const seek = useCallback(
    (second: number) => {
      const audio = player();
      if (!own() || audio.error) return;
      audio.currentTime = within(second);
      audio.dispatchEvent(new Event("claim"));
    },
    [own],
  );

  // The speed of this hook's clip, changed as it plays.
  const setRate = useCallback(
    (rate: number) => {
      if (owner === id) setSpeed(player(), rate);
    },
    [id],
  );

  // A layout effect, so that it is in place before a child's effect calls play.
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop();
    };
  }, [stop]);

  return {
    playing: state === "playing",
    state,
    broken,
    waiting,
    position,
    play,
    stop,
    resume,
    seek,
    setRate,
  };
}
