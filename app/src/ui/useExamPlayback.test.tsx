// Exam conditions: docs/listening.md §2, §7, §8, §9.

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useAudio } from "../lib/audio";
import { fakeMedia } from "./test-media";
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
  await act(() => other.result.current.play("b.mp4"));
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
