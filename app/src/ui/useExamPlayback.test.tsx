// Exam conditions: docs/listening.md §2, §7, §8, §9.

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { onClipUnavailableOffline, useAudio } from "../lib/audio";
import { fakeMedia } from "../lib/test-media";
import {
  EXAM_GAP_SEC,
  EXAM_QUESTION_LEAD_SEC,
  useExamPlayback,
} from "./useExamPlayback";

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  vi.useFakeTimers();
  media = fakeMedia();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const wait = async (seconds: number) => {
  await act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
};
const exam = (plays: number, question?: string) =>
  renderHook(() => useExamPlayback({ clip: "c.mp4", question, plays }));
const start = async (hook: ReturnType<typeof exam>) => {
  await act(async () => {
    hook.result.current.start();
    await Promise.resolve();
  });
};

test("HSK 1 to 3 hear the clip twice, six seconds apart", async () => {
  expect(EXAM_GAP_SEC).toBe(6);
  const hook = exam(2);
  expect(hook.result.current).toMatchObject({ phase: "ready", heard: 0 });
  await start(hook);
  expect(hook.result.current).toMatchObject({ phase: "playing", play: 1 });
  media.reach(4);
  expect(hook.result.current.heard).toBe(4);
  media.end();
  expect(hook.result.current).toMatchObject({
    phase: "quiet",
    play: 2,
    quiet: 6,
    heard: null,
  });
  await wait(2);
  expect(hook.result.current.quiet).toBe(4);
  expect(media.played).toEqual(["c.mp4"]);
  await wait(4);
  expect(media.played).toEqual(["c.mp4", "c.mp4"]);
  expect(hook.result.current).toMatchObject({ phase: "playing", play: 2 });
  media.end();
  expect(hook.result.current).toMatchObject({ phase: "done", heard: null });
  await wait(60);
  expect(media.played).toHaveLength(2);
});

test("HSK 4 and above hear it once", async () => {
  const hook = exam(1);
  await start(hook);
  media.end();
  expect(hook.result.current.phase).toBe("done");
});

test("a spoken question follows the clip on every play", async () => {
  expect(EXAM_QUESTION_LEAD_SEC).toBe(1);
  const hook = exam(2, "q.mp4");
  await start(hook);
  media.end();
  expect(hook.result.current).toMatchObject({
    phase: "quiet",
    play: 1,
    quiet: 1,
  });
  await wait(1);
  expect(hook.result.current.heard).toBeNull();
  media.end();
  await wait(EXAM_GAP_SEC);
  media.end();
  await wait(1);
  media.end();
  expect(media.played).toEqual(["c.mp4", "q.mp4", "c.mp4", "q.mp4"]);
  expect(hook.result.current.phase).toBe("done");
});

test("there is no starting again while it runs or once it is over", async () => {
  const hook = exam(1);
  await start(hook);
  await start(hook);
  media.end();
  await start(hook);
  expect(media.played).toEqual(["c.mp4"]);
});

test("once heard through it stays done, whatever plays next", async () => {
  const hook = exam(1);
  const other = renderHook(useAudio);
  await start(hook);
  media.end();
  await act(() => other.result.current.play("/audio/b.mp4"));
  expect(hook.result.current).toMatchObject({ phase: "done", heard: null });
});

test("one cut off from outside goes on where it was", async () => {
  const hook = exam(2);
  await start(hook);
  media.reach(3);
  media.interrupt();
  expect(hook.result.current.phase).toBe("interrupted");
  await start(hook);
  expect(hook.result.current).toMatchObject({
    phase: "playing",
    play: 1,
    heard: 3,
  });
});

test("a clip that cannot be played uses up no play", async () => {
  const hook = exam(2);
  await start(hook);
  media.end();
  await wait(EXAM_GAP_SEC);
  media.fail();
  expect(hook.result.current).toMatchObject({ phase: "failed", play: 2 });
  await start(hook);
  expect(hook.result.current).toMatchObject({ phase: "playing", play: 2 });
});

test.each(["reset", "unmount"] as const)(
  "%s in the quiet stops it for good",
  async (how) => {
    const hook = exam(2);
    await start(hook);
    media.end();
    act(() => {
      if (how === "reset") hook.result.current.reset();
      else hook.unmount();
    });
    await wait(60);
    expect(media.played).toHaveLength(1);
    if (how === "reset") expect(hook.result.current.phase).toBe("ready");
  },
);

const replace = async () => {
  const other = renderHook(useAudio);
  await act(() => other.result.current.play("/audio/b.mp4"));
};
const background = () => {
  const shown = vi
    .spyOn(document, "visibilityState", "get")
    .mockReturnValue("hidden");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  // Back in front.
  return () => shown.mockReturnValue("visible");
};
const refuseNext = () => {
  media.play.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
};

test("in the background the sound waits, and goes on where it was", async () => {
  const hook = exam(2);
  await start(hook);
  media.reach(3);
  const back = background();
  expect(media.paused).toBe(true);
  expect(hook.result.current.phase).toBe("interrupted");
  back();
  await start(hook);
  expect(hook.result.current).toMatchObject({ phase: "playing", heard: 3 });
  expect(media.played).toHaveLength(2);
});

test("in the background the quiet waits, and goes on where it was", async () => {
  const hook = exam(2);
  await start(hook);
  media.end();
  await wait(2);
  const back = background();
  expect(hook.result.current).toMatchObject({ phase: "interrupted", play: 2 });
  await wait(60);
  expect(media.played).toHaveLength(1);
  back();
  await start(hook);
  expect(hook.result.current).toMatchObject({ phase: "quiet", quiet: 4 });
  await wait(4);
  expect(hook.result.current).toMatchObject({ phase: "playing", play: 2 });
});

test.each([
  ["between two plays", undefined, EXAM_GAP_SEC],
  ["before its question", "q.mp4", EXAM_QUESTION_LEAD_SEC],
])("a clip replaced %s is not heard again", async (_, question, quiet) => {
  const hook = exam(2, question);
  await start(hook);
  media.end();
  await replace();
  expect(hook.result.current).toMatchObject({ phase: "quiet", quiet });
  await wait(quiet);
  expect(media.played).toEqual(["c.mp4", "b.mp4", question ?? "c.mp4"]);
});

test("a play cut off by another clip goes on where it was", async () => {
  const hook = exam(1);
  await start(hook);
  media.reach(3);
  await replace();
  expect(hook.result.current).toMatchObject({
    phase: "interrupted",
    heard: 3,
  });
  await start(hook);
  expect(hook.result.current).toMatchObject({ phase: "playing", heard: 3 });
  expect(media.element.currentTime).toBe(3);
});

test("a cut-off play whose file is gone by then has failed", async () => {
  const hook = exam(1);
  await start(hook);
  media.reach(3);
  await replace();
  media.play.mockRejectedValueOnce(new DOMException("", "NotSupportedError"));
  await start(hook);
  expect(hook.result.current.phase).toBe("failed");
});

test("reset stops the sound", async () => {
  const hook = exam(2);
  await start(hook);
  act(() => {
    hook.result.current.reset();
  });
  expect(media.paused).toBe(true);
  expect(hook.result.current.phase).toBe("ready");
});

test("every quiet counts from the start", async () => {
  const hook = exam(3);
  await start(hook);
  media.end();
  await wait(EXAM_GAP_SEC);
  media.end();
  expect(hook.result.current).toMatchObject({ phase: "quiet", quiet: 6 });
});

test("a failed spoken question is retried, not its clip", async () => {
  const hook = exam(1, "q.mp4");
  await start(hook);
  media.end();
  await wait(EXAM_QUESTION_LEAD_SEC);
  media.fail();
  await start(hook);
  expect(media.played).toEqual(["c.mp4", "q.mp4", "q.mp4"]);
});

// Playing, on a hook whose clip a test can change.
const startedByClip = async () => {
  const hook = renderHook(
    (clip: string) => useExamPlayback({ clip, plays: 1 }),
    { initialProps: "c.mp4" },
  );
  await act(async () => {
    hook.result.current.start();
    await Promise.resolve();
  });
  return hook;
};

test("a new clip or question starts afresh, the old sound stopped", async () => {
  const hook = await startedByClip();
  media.reach(3);
  hook.rerender("d.mp4");
  expect(media.paused).toBe(true);
  expect(hook.result.current).toMatchObject({ phase: "ready", heard: 0 });
});

test("a refused start leaves the start to be tapped", async () => {
  const hook = exam(2);
  refuseNext();
  await start(hook);
  expect(hook.result.current).toMatchObject({ phase: "ready", heard: 0 });
  await start(hook);
  expect(hook.result.current.phase).toBe("playing");
});

test("a play refused after the quiet waits for a tap", async () => {
  const hook = exam(2);
  await start(hook);
  media.end();
  refuseNext();
  await wait(EXAM_GAP_SEC);
  expect(hook.result.current).toMatchObject({ phase: "interrupted", play: 2 });
  await start(hook);
  expect(hook.result.current).toMatchObject({ phase: "playing", play: 2 });
});

test("start is the same function on every render", async () => {
  const hook = exam(1);
  const given = hook.result.current.start;
  await start(hook);
  expect(hook.result.current.start).toBe(given);
});

test("sound nothing here asked for is stopped", async () => {
  const hook = exam(2);
  const press = () => {
    media.emit("play", () => {
      media.paused = media.ended = false;
    });
  };
  await start(hook);
  media.end();
  press();
  expect(media.paused).toBe(true);
  expect(hook.result.current.phase).toBe("quiet");
  await wait(EXAM_GAP_SEC);
  media.end();
  press();
  expect(media.paused).toBe(true);
  expect(hook.result.current.phase).toBe("done");
});

const press = () => {
  media.emit("play", () => {
    media.paused = media.ended = false;
  });
};

test("nothing starts while the app is hidden", async () => {
  const hook = exam(1);
  background();
  await start(hook);
  expect(media.played).toEqual([]);
  expect(hook.result.current.phase).toBe("ready");
});

// docs/contracts/app.md, useExamPlayback.
test("a file that breaks half way is cut off; the next tap goes on, or fails", async () => {
  const offline = vi.fn();
  const forget = onClipUnavailableOffline(offline);
  const hook = exam(1);
  await start(hook);
  media.reach(3);
  media.fail();
  expect(hook.result.current.phase).toBe("interrupted");
  await start(hook);
  expect(hook.result.current).toMatchObject({ phase: "playing", heard: 3 });
  media.fail();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  media.play.mockRejectedValueOnce(new DOMException("", "NotSupportedError"));
  offline.mockClear();
  await start(hook);
  expect(hook.result.current.phase).toBe("failed");
  expect(offline).toHaveBeenCalled();
  // And from there again, once it can be had.
  await start(hook);
  expect(media.element.currentTime).toBe(3);
  forget();
});

test("after a change of clip a key does not play the old one", async () => {
  const hook = await startedByClip();
  hook.rerender("d.mp4");
  press();
  expect(media.paused).toBe(true);
});

test.each(["after the quiet", "going on"])(
  "a key does not play what was refused %s",
  async (when) => {
    const hook = exam(2);
    await start(hook);
    if (when === "going on") media.interrupt();
    else media.end();
    refuseNext();
    if (when === "going on") await start(hook);
    else await wait(EXAM_GAP_SEC);
    press();
    expect(media.paused).toBe(true);
  },
);

const resumed = (done: number, question?: string) =>
  renderHook(() =>
    useExamPlayback({ clip: "c.mp4", question, plays: 2, gapSec: 3, done }),
  );

test("the gap between plays can be another, and each full play counts", async () => {
  const hook = resumed(0, "q.mp4");
  await start(hook);
  media.end();
  expect(hook.result.current.done).toBe(0);
  await wait(1);
  media.end();
  expect(hook.result.current).toMatchObject({ done: 1, quiet: 3 });
  await wait(3);
  media.end();
  await wait(1);
  media.end();
  expect(hook.result.current).toMatchObject({ phase: "done", done: 2 });
});

test("plays heard before are not given again", async () => {
  const hook = resumed(1);
  expect(hook.result.current).toMatchObject({
    phase: "ready",
    play: 2,
    done: 1,
    left: 1,
  });
  await start(hook);
  media.end();
  expect(hook.result.current).toMatchObject({ phase: "done", done: 2 });
  expect(media.played).toEqual(["c.mp4"]);
});

test("with all of them heard there is nothing to start", async () => {
  const hook = resumed(2, "q.mp4");
  expect(hook.result.current).toMatchObject({
    phase: "done",
    done: 2,
    left: 0,
  });
  await start(hook);
  await wait(60);
  expect(media.played).toEqual([]);
});

test("another clip starts from the plays heard of it", async () => {
  const hook = renderHook(
    ({ clip, done }) => useExamPlayback({ clip, plays: 2, done }),
    { initialProps: { clip: "c.mp4", done: 0 } },
  );
  hook.rerender({ clip: "d.mp4", done: 1 });
  expect(hook.result.current).toMatchObject({ play: 2, done: 1, left: 1 });
  await act(async () => {
    hook.result.current.start();
    await Promise.resolve();
  });
  media.end();
  expect(hook.result.current.phase).toBe("done");
  expect(media.played).toEqual(["d.mp4"]);
});
