import { act, renderHook } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import {
  audioUrl,
  onClipUnavailableOffline,
  prefetchClips,
  SLOW_RATE,
  useAudio,
} from "./audio";
import { CLIP_LIMIT_MS } from "./config";

// jsdom has no media playback: these stand in for the element's own behaviour.
let element: HTMLMediaElement;
let paused = true;
const emit = (event: string) => element.dispatchEvent(new Event(event));
const play = vi.spyOn(HTMLMediaElement.prototype, "play");
const pause = vi.spyOn(HTMLMediaElement.prototype, "pause");
vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockImplementation(
  () => paused,
);
let ended = false;
vi.spyOn(HTMLMediaElement.prototype, "ended", "get").mockImplementation(
  () => ended,
);
// jsdom has no `error` to spy on.
let broken = false;
Object.defineProperty(HTMLMediaElement.prototype, "error", {
  configurable: true,
  get: () => (broken ? { code: 4 } : null),
});

beforeEach(() => {
  paused = true;
  ended = false;
  broken = false;
  play.mockReset().mockImplementation(function (this: HTMLMediaElement) {
    element = this; // eslint-disable-line @typescript-eslint/no-this-alias -- the test needs the app's one element
    paused = false;
    emit("play");
    return Promise.resolve();
  });
  pause.mockReset().mockImplementation(() => {
    paused = true;
    emit("pause");
  });
});

// docs/contracts/content.md, rule 6 and Serving.
test("a clip is served under /audio/", () => {
  expect(audioUrl("r11/vw_1.mp4")).toBe("/audio/r11/vw_1.mp4");
});

// docs/code-standards.md §1, audio.
test("playing follows the element's events", async () => {
  const { result } = renderHook(useAudio);
  expect(result.current.playing).toBe(false);
  await act(() => result.current.play("a.mp3", { rate: SLOW_RATE }));
  expect(result.current.playing).toBe(true);
  expect(element.playbackRate).toBe(0.75);
  expect(element.preservesPitch).toBe(true);
  act(() => {
    paused = true;
    emit("ended");
  });
  expect(result.current.playing).toBe(false);
});

// docs/vocabulary.md: tapping another play button stops the active clip.
test("only one clip plays at a time", async () => {
  const first = renderHook(useAudio);
  const second = renderHook(useAudio);
  await act(() => first.result.current.play("a.mp3"));
  const used = element;
  await act(() => second.result.current.play("b.mp3"));
  expect(element).toBe(used);
  expect(element.src).toContain("b.mp3");
  expect(element.playbackRate).toBe(1);
  expect(first.result.current.playing).toBe(false);
  expect(second.result.current.playing).toBe(true);

  act(() => {
    first.result.current.stop();
  });
  first.unmount();
  expect(second.result.current.playing).toBe(true);
});

test("its clip stops when the screen goes away", async () => {
  const { result, unmount } = renderHook(useAudio);
  await act(() => result.current.play("a.mp3"));
  unmount();
  expect(paused).toBe(true);
});

test.each(["pause", "error"])(
  "playing stops when the element reports %s from outside",
  async (event) => {
    const { result } = renderHook(useAudio);
    await act(() => result.current.play("a.mp3"));
    act(() => {
      paused = true;
      emit(event);
    });
    expect(result.current.playing).toBe(false);
  },
);

// What a player with its own controls needs (docs/listening.md §3, §7.5).
const finish = () => {
  act(() => {
    paused = true;
    ended = true;
    emit("ended");
  });
};
const moveTo = (seconds: number) => {
  act(() => {
    element.currentTime = seconds;
    emit("timeupdate");
  });
};

test("a clip can start partway in", async () => {
  const { result } = renderHook(useAudio);
  await act(() => result.current.play("a.mp3", { from: 6 }));
  expect(element.currentTime).toBe(6);
  expect(result.current.position).toBe(6);
  // The next clip starts at its own beginning.
  await act(() => result.current.play("b.mp3"));
  expect(result.current.position).toBe(0);
});

test("the position follows the element, for the owner only", async () => {
  const first = renderHook(useAudio);
  const second = renderHook(useAudio);
  await act(() => first.result.current.play("a.mp3"));
  moveTo(2.5);
  expect(first.result.current.position).toBe(2.5);
  expect(second.result.current.position).toBe(0);
});

test("a stopped clip goes on from where it was, without loading again", async () => {
  const { result } = renderHook(useAudio);
  await act(() => result.current.play("a.mp3"));
  moveTo(3);
  act(() => {
    result.current.stop();
  });
  expect(result.current.state).toBe("paused");
  const loaded = vi.spyOn(element, "src", "set");
  await act(async () => {
    await expect(result.current.resume()).resolves.toBe("played");
  });
  expect(result.current.state).toBe("playing");
  expect(result.current.position).toBe(3);
  expect(loaded).not.toHaveBeenCalled();
  loaded.mockRestore();
});

test("a clip that ran to its end is told apart from a paused one", async () => {
  const { result } = renderHook(useAudio);
  expect(result.current.state).toBe("idle");
  await act(() => result.current.play("a.mp3"));
  expect(result.current.state).toBe("playing");
  finish();
  expect(result.current.state).toBe("ended");
  // There is nothing left to go on with.
  play.mockClear();
  await expect(result.current.resume()).resolves.toBe("cancelled");
  expect(play).not.toHaveBeenCalled();
});

test("another clip leaves a hook idle, and it cannot touch it", async () => {
  const first = renderHook(useAudio);
  const second = renderHook(useAudio);
  await act(() => first.result.current.play("a.mp3"));
  await act(() => second.result.current.play("b.mp3"));
  expect(first.result.current.state).toBe("idle");
  act(() => {
    second.result.current.stop();
  });
  play.mockClear();
  await expect(first.result.current.resume()).resolves.toBe("cancelled");
  expect(play).not.toHaveBeenCalled();
  act(() => {
    first.result.current.setRate(SLOW_RATE);
    first.result.current.seek(5);
  });
  expect(element.playbackRate).toBe(1);
  expect(element.currentTime).toBe(0);
});

test("the speed changes as the clip plays, and stays when it goes on", async () => {
  const { result } = renderHook(useAudio);
  await act(() => result.current.play("a.mp3"));
  act(() => {
    result.current.setRate(SLOW_RATE);
  });
  expect(result.current.state).toBe("playing");
  act(() => {
    result.current.stop();
  });
  await act(() => result.current.resume());
  expect(element.playbackRate).toBe(SLOW_RATE);
  expect(element.defaultPlaybackRate).toBe(SLOW_RATE);
});

test("a clip that could not be played is nowhere, and is not resumed", async () => {
  const { result } = renderHook(useAudio);
  await act(() => result.current.play("a.mp3", { from: 3 }));
  act(() => {
    broken = paused = true;
    emit("error");
  });
  expect(result.current.state).toBe("idle");
  expect(result.current.position).toBe(0);
  play.mockClear();
  await expect(result.current.resume()).resolves.toBe("cancelled");
  act(() => {
    result.current.seek(5);
  });
  expect(play).not.toHaveBeenCalled();
  expect(element.currentTime).toBe(3);
});

// The element says nothing more after some refusals.
test("a refused play is seen without an event from the element", async () => {
  const { result } = renderHook(useAudio);
  play.mockImplementationOnce(() => {
    paused = false;
    return Promise.resolve().then(() => {
      paused = true;
      throw new DOMException("", "NotAllowedError");
    });
  });
  await act(() => result.current.play("a.mp3"));
  expect(result.current.playing).toBe(false);
});

// docs/listening.md §2: scrubbing between lines, playing or not.
test("a clip is moved without playing or pausing it", async () => {
  const { result } = renderHook(useAudio);
  await act(() => result.current.play("a.mp3"));
  act(() => {
    result.current.seek(4);
  });
  expect(result.current.state).toBe("playing");
  act(() => {
    result.current.stop();
  });
  // In an act of its own: a paused element says nothing by itself.
  act(() => {
    result.current.seek(2);
  });
  expect(result.current.state).toBe("paused");
  expect(result.current.position).toBe(2);
});

test.each([-5, NaN, Infinity])(
  "a clip asked to start or move to %s goes to its beginning",
  async (second) => {
    const { result } = renderHook(useAudio);
    // As an element does with what is no number.
    const time = vi.spyOn(HTMLMediaElement.prototype, "currentTime", "set");
    await act(() => result.current.play("a.mp3", { from: second }));
    act(() => {
      result.current.seek(second);
    });
    expect(time.mock.calls).toEqual([[0], [0]]);
    expect(result.current.state).toBe("playing");
    time.mockRestore();
  },
);

test("a hook's clip is given up when the screen shows another", async () => {
  const hook = renderHook((shown: string) => useAudio(shown), {
    initialProps: "a.mp3",
  });
  await act(() => hook.result.current.play("a.mp3", { from: 3 }));
  expect(hook.result.current.state).toBe("playing");
  hook.rerender("b.mp3");
  expect(paused).toBe(true);
  expect(hook.result.current).toMatchObject({ state: "idle", position: 0 });
  play.mockClear();
  await expect(hook.result.current.resume()).resolves.toBe("cancelled");
  expect(play).not.toHaveBeenCalled();
  // The next one, asked for as the screen changes, is its own.
  await act(async () => {
    const started = hook.result.current.play("c.mp3");
    hook.rerender("c.mp3");
    await started;
  });
  expect(hook.result.current.state).toBe("playing");
});

test("a resume the browser refuses says so", async () => {
  const { result } = renderHook(useAudio);
  await act(() => result.current.play("a.mp3"));
  act(() => {
    result.current.stop();
  });
  play.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
  await act(async () => {
    await expect(result.current.resume()).resolves.toBe("blocked");
  });
  expect(result.current.state).toBe("paused");
});

test("nothing is resumed once the screen has gone", async () => {
  const { result, unmount } = renderHook(useAudio);
  await act(() => result.current.play("a.mp3"));
  unmount();
  play.mockClear();
  await expect(result.current.resume()).resolves.toBe("cancelled");
  expect(play).not.toHaveBeenCalled();
});

// The first hook hears of it before the element reports anything.
test("playing moves on as soon as another clip is asked for", async () => {
  const first = renderHook(useAudio);
  const second = renderHook(useAudio);
  await act(() => first.result.current.play("a.mp3"));
  play.mockReturnValue(new Promise(() => undefined));
  act(() => {
    void second.result.current.play("b.mp3");
  });
  expect(first.result.current.playing).toBe(false);
});

test("an unmounted hook leaves no listener on the element", () => {
  const added = vi.spyOn(HTMLMediaElement.prototype, "addEventListener");
  const removed = vi.spyOn(HTMLMediaElement.prototype, "removeEventListener");
  renderHook(useAudio).unmount();
  expect(added).toHaveBeenCalled();
  expect(removed.mock.calls).toEqual(added.mock.calls);
  added.mockRestore();
  removed.mockRestore();
});

test.each([
  ["NotAllowedError", "blocked"],
  ["NotSupportedError", "failed"],
  ["AbortError", "cancelled"],
])("a %s resolves play to %s", async (name, outcome) => {
  play.mockRejectedValue(new DOMException("", name));
  const { result } = renderHook(useAudio);
  await expect(result.current.play("a.mp3")).resolves.toBe(outcome);
  expect(result.current.playing).toBe(false);
});

test("a clip that starts resolves play to played", async () => {
  const { result } = renderHook(useAudio);
  await act(async () => {
    await expect(result.current.play("a.mp3")).resolves.toBe("played");
  });
});

test("play does nothing once the screen has gone", async () => {
  const { result, unmount } = renderHook(useAudio);
  unmount();
  await expect(result.current.play("a.mp3")).resolves.toBe("cancelled");
  expect(play).not.toHaveBeenCalled();
});

test("a screen may play as it mounts in Strict Mode", async () => {
  const outcomes: Promise<string>[] = [];
  renderHook(
    () => {
      const { play: start } = useAudio();
      useEffect(() => {
        outcomes.push(start("a.mp3"));
      }, [start]);
    },
    { reactStrictMode: true },
  );
  await act(() => Promise.all(outcomes));
  await expect(outcomes.at(-1)).resolves.toBe("played");
  expect(paused).toBe(false);
});

// docs/vocabulary.md 9.5.
test("a clip that fails without a connection is told, and only then", async () => {
  const told = vi.fn();
  const forget = onClipUnavailableOffline(told);
  const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  const { result } = renderHook(useAudio);
  const failing = async (name: string) => {
    play.mockRejectedValueOnce(new DOMException("", name));
    await act(() => result.current.play("a.mp3"));
  };
  await failing("NotSupportedError");
  onLine.mockReturnValue(false);
  await failing("NotAllowedError");
  await failing("AbortError");
  expect(told).not.toHaveBeenCalled();
  await failing("NotSupportedError");
  expect(told).toHaveBeenCalledTimes(1);
  forget();
  await failing("NotSupportedError");
  expect(told).toHaveBeenCalledTimes(1);
  onLine.mockRestore();
});

test("a session's clips are fetched ahead, each once", async () => {
  const fetched = vi.fn((url: string) =>
    url.endsWith("b.mp4")
      ? Promise.reject(new TypeError("offline"))
      : Promise.resolve(new Response("clip")),
  );
  vi.stubGlobal("fetch", fetched);
  await prefetchClips(["a.mp4", null, "b.mp4", "a.mp4"]);
  expect(fetched.mock.calls.map(([url]) => url)).toEqual([
    "/audio/a.mp4",
    "/audio/b.mp4",
  ]);
  vi.unstubAllGlobals();
});

test("clips are fetched ahead four at a time, none twice on its way", async () => {
  const answer: (() => void)[] = [];
  const asked: string[] = [];
  vi.stubGlobal("fetch", (url: string) => {
    asked.push(url);
    return new Promise<Response>((done) => {
      answer.push(() => {
        done(new Response("clip"));
      });
    });
  });
  const paths = Array.from({ length: 9 }, (_, i) => `${String(i)}.mp4`);
  const done = Promise.all([prefetchClips(paths), prefetchClips(paths)]);
  for (let answered = 0; answered < paths.length; answered++) {
    await vi.waitFor(() => {
      expect(asked).toHaveLength(Math.min(answered + 4, paths.length));
    });
    answer[answered]?.();
  }
  await done;
  expect(asked).toEqual(paths.map((path) => `/audio/${path}`));
  // Once it has arrived it may be asked for again: the store answers.
  const again = prefetchClips(["0.mp4"]);
  answer.at(-1)?.();
  await vi.waitFor(() => {
    expect(asked).toHaveLength(paths.length + 1);
  });
  answer.at(-1)?.();
  await again;
  vi.unstubAllGlobals();
});

test("a clip that never answers gives up its turn", async () => {
  const limits: AbortController[] = [];
  const limit = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => {
    const controller = new AbortController();
    limits.push(controller);
    return controller.signal;
  });
  const asked: string[] = [];
  vi.stubGlobal("fetch", (url: string, { signal }: { signal: AbortSignal }) => {
    asked.push(url);
    return new Promise<Response>((_, fail) => {
      signal.addEventListener("abort", () => {
        fail(new DOMException("too long", "TimeoutError"));
      });
    });
  });
  const done = prefetchClips(["a", "b", "c", "d", "e"]);
  await vi.waitFor(() => {
    expect(asked).toHaveLength(4);
  });
  expect(limit).toHaveBeenCalledWith(CLIP_LIMIT_MS);
  limits[0]?.abort();
  await vi.waitFor(() => {
    expect(asked).toHaveLength(5);
  });
  for (const each of limits) each.abort();
  await done;
  limit.mockRestore();
  vi.unstubAllGlobals();
});

test("nothing is fetched ahead for a learner who saves data", async () => {
  const fetched = vi.fn();
  vi.stubGlobal("fetch", fetched);
  vi.stubGlobal("navigator", { connection: { saveData: true } });
  await prefetchClips(["a.mp4"]);
  expect(fetched).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});
