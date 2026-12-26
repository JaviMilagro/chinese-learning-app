// The controls of a clip: docs/listening.md §2, §3, §4.3, §8.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SLOW_RATE } from "../lib/audio";
import { AudioPlayer } from "./AudioPlayer";
import { fakeMedia } from "../lib/test-media";
import { useClipPlayer } from "./useClipPlayer";
import { EXAM_GAP_SEC } from "./useExamPlayback";

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  media = fakeMedia();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const LINES = [
  { startSec: 0, endSec: 3, bars: [10, 20] },
  { startSec: 3, endSec: 6, bars: [10, 20] },
  { startSec: 6, endSec: 9, bars: [10, 20] },
];

function Harness({ plays }: { plays: number }) {
  const player = useClipPlayer({ clip: "c.mp4", lines: LINES, plays });
  return (
    <>
      <AudioPlayer player={player} />
      <button
        type="button"
        onClick={() => {
          player.setExam(!player.examOn);
        }}
      >
        Exam
      </button>
    </>
  );
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tap = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(button(name));
    await Promise.resolve();
  });
};
const status = () => screen.getByRole("status").textContent;
const current = () =>
  screen.getByRole("button", { current: true }).getAttribute("aria-label");
const heard = (container: HTMLElement) =>
  container.querySelectorAll("[data-heard]").length;

test("plays, pauses and goes on", async () => {
  const { container } = render(<Harness plays={2} />);
  expect(status()).toBe("Ready to play");
  await tap("Play clip");
  expect(status()).toBe("Playing… · 1×");
  media.reach(4);
  expect(current()).toBe("Line 2 of 3, at 0:03");
  expect(heard(container)).toBe(3);
  await tap("Pause clip");
  expect(status()).toBe("Paused");
  await tap("Play clip");
  expect(media.element.currentTime).toBe(4);
  media.end();
  expect(status()).toBe("Clip finished");
  expect(heard(container)).toBe(6);
  await tap("Play clip");
  expect(media.element.currentTime).toBe(0);
});

test("slow speed applies at once, and the times are longer", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  await tap("Slow speed, 0.75×");
  expect(media.element.playbackRate).toBe(SLOW_RATE);
  expect(status()).toBe("Playing… · 0.75×");
  expect(screen.getByText("0:12")).toBeInTheDocument();
  expect(current()).toBe("Line 1 of 3, at 0:00");
  await tap("Slow speed, 0.75×");
  expect(media.element.playbackRate).toBe(1);
  expect(screen.getByText("0:09")).toBeInTheDocument();
});

test("a segment picked while quiet is where the next play starts", async () => {
  render(<Harness plays={2} />);
  await tap(/^Line 3 of 3/);
  expect(media.played).toEqual([]);
  expect(status()).toBe("Line 3");
  await tap("Play clip");
  expect(media.element.currentTime).toBe(6);
  await tap(/^Line 2 of 3/);
  // Moved, not loaded again.
  expect(media.played).toHaveLength(1);
  expect(media.element.currentTime).toBe(3);
  expect(status()).toBe("Playing… · 1×");
});

test("Line says the current line again, or the one just before", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  media.reach(5);
  await tap(/^Line: /);
  expect(media.element.currentTime).toBe(3);
  media.reach(6.5);
  await tap(/^Line: /);
  expect(media.element.currentTime).toBe(3);
  media.reach(0.5);
  await tap(/^Line: /);
  expect(media.element.currentTime).toBe(0);
});

test("a clip that cannot be played says so, and can be tried again", async () => {
  render(<Harness plays={2} />);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValueOnce(
    new DOMException("", "NotSupportedError"),
  );
  await tap("Play clip");
  expect(status()).toBe("Could not play · tap play to try again");
  await tap("Play clip");
  expect(status()).toBe("Playing… · 1×");
});

test("Exam conditions lock everything until both plays finish", async () => {
  vi.useFakeTimers();
  render(<Harness plays={2} />);
  await tap("Slow speed, 0.75×");
  await tap("Exam");
  const locked = () => [
    button("Slow speed, 0.75×"),
    button(/^Line: /),
    button(/^Line 1 of 3/),
  ];
  for (const control of locked()) expect(control).toBeDisabled();
  expect(button("Slow speed, 0.75×")).toHaveTextContent("1×");
  expect(status()).toBe("Tap play · plays twice, no pause");
  await tap("Start exam playback");
  expect(media.element.playbackRate).toBe(1);
  expect(status()).toBe("Playing… 1 of 2");
  expect(button("Playing in exam conditions, no pause")).toBeDisabled();
  media.end();
  expect(status()).toBe(`Pause before play 2 of 2 · 6 s`);
  await act(() => vi.advanceTimersByTimeAsync(EXAM_GAP_SEC * 1000));
  media.interrupt();
  expect(status()).toBe("Interrupted · tap play to go on");
  await tap("Go on with the clip");
  media.end();
  expect(status()).toBe("2 of 2 played · answer now");
  for (const control of locked()) expect(control).toBeEnabled();
  expect(screen.getAllByText("0:09")).toHaveLength(2);
  // Practice again, on the same clip.
  await tap("Play clip");
  expect(status()).toBe("Playing… · 1×");
});

test("switching Exam conditions off in mid-play stops the clip", async () => {
  vi.useFakeTimers();
  render(<Harness plays={1} />);
  await tap("Exam");
  expect(status()).toBe("Tap play · plays once, no pause");
  await tap("Start exam playback");
  await tap("Exam");
  expect(media.paused).toBe(true);
  expect(status()).toBe("Ready to play");
});

test("sound held for more of the file shows the waiting state", async () => {
  render(<Harness plays={2} />);
  const waits = () => {
    media.emit("waiting", () => undefined);
  };
  await tap("Play clip");
  waits();
  expect(status()).toBe("Loading…");
  media.emit("playing", () => undefined);
  expect(status()).toBe("Playing… · 1×");
  await tap("Exam");
  await tap("Start exam playback");
  waits();
  expect(status()).toBe("Loading…");
});

test("a file that breaks half way says it could not be played", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  media.fail();
  expect(status()).toBe("Could not play · tap play to try again");
});
