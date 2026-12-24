import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { SLOW_RATE, useAudio } from "./audio";

// jsdom has no media playback: these stand in for the element's own behaviour.
let element: HTMLMediaElement;
let paused = true;
const emit = (event: string) => element.dispatchEvent(new Event(event));
const play = vi.spyOn(HTMLMediaElement.prototype, "play");
const pause = vi.spyOn(HTMLMediaElement.prototype, "pause");
vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockImplementation(
  () => paused,
);

beforeEach(() => {
  paused = true;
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

test.each([
  ["NotSupportedError", false],
  ["AbortError", true],
])("a %s resolves play to %s", async (name, played) => {
  play.mockRejectedValue(new DOMException("", name));
  const { result } = renderHook(useAudio);
  await expect(result.current.play("a.mp3")).resolves.toBe(played);
  expect(result.current.playing).toBe(false);
});
