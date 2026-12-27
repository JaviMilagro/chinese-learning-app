// Part 2 of HSK Speaking, describe a picture (docs/test-me-speaking.md §3.1).

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { button, tap } from "../../lib/test-media";
import {
  answers,
  wait,
  startFakes,
  stopFakes,
  secondTap,
  type FakeMicrophone,
} from "./fake-microphone";
import { Part2 } from "./Part2";
import type { Answer } from "./useAnswers";
import type { Send } from "./useRecording";

const PICTURES = [1, 2].map((n) => ({
  id: `set/S2/${String(n)}`,
  image: `speaking/${String(n)}.webp`,
  alt: `Picture number ${String(n)}.`,
}));
let mic: FakeMicrophone;
beforeEach(() => {
  mic = startFakes();
});
afterEach(stopFakes);

const status = () => document.querySelector("p[role=status]")?.textContent;
const alerted = () => document.activeElement?.textContent;

const open = (send: Send = answers()) => {
  const done = vi.fn<(all: Answer[]) => void>();
  render(
    <Part2
      level={3}
      items={PICTURES}
      send={send}
      onDone={done}
      onBack={() => undefined}
    />,
  );
  return done;
};
const picture = () => screen.getByRole("img");
const loaded = () => {
  fireEvent.load(picture());
};
const given = [
  { text: "好", uncertain: [] },
  { text: "好", uncertain: [] },
];

test("each picture is described in 15 seconds, in Chinese only", async () => {
  const send = answers();
  const done = open(send);
  expect(screen.getByRole("heading").textContent).toBe("Describe a picture");
  expect(document.title).toContain("HSK 3 Speaking · Part 2");
  // One box to a clause, so the words are the paragraph's.
  const asked = screen.getByText(
    (_, element) =>
      element?.tagName === "P" &&
      element.textContent === "请看这张照片，说一说你看到了什么。",
  );
  expect([...asked.children].map((one) => one.textContent)).toEqual([
    "请看这张照片，",
    "说一说你看到了什么。",
  ]);
  expect(asked.lang).toBe("zh-CN");
  expect(picture().getAttribute("src")).toBe("/images/speaking/1.webp");
  expect(picture().getAttribute("alt")).toBe("Picture number 1.");
  // Not before the picture can be seen.
  expect(screen.queryByRole("button", { name: "Start recording" })).toBeNull();
  loaded();
  expect(mic.open).toBe(0);
  await secondTap("Start recording");
  expect(mic.asked).toHaveLength(0);
  await tap("Start recording");
  expect(status()).toBe("Recording");
  expect(picture()).toBeDefined();
  const clock = screen.getByRole("timer");
  expect(clock.textContent).toContain("0:15");
  await wait(9);
  expect(clock.dataset.warning).toBeUndefined();
  await wait(1);
  expect(clock.dataset.warning).toBe("1");
  await wait(2);
  expect(clock.dataset.warning).toBe("2");
  await wait(3);
  expect(send).toHaveBeenCalledOnce();
  await tap("Next picture");
  expect(status()).toBe("Picture 2 of 2");
  expect(screen.queryByRole("button", { name: "Start recording" })).toBeNull();
  loaded();
  await tap("Start recording");
  await wait(1);
  await tap("Done");
  await tap("Finish part 2");
  expect(done).toHaveBeenCalledExactlyOnceWith([
    { itemId: "set/S2/1", ...given[0] },
    { itemId: "set/S2/2", ...given[1] },
  ]);
});

test("a picture that does not load is never replaced by its words", async () => {
  const done = open();
  fireEvent.error(picture());
  expect(screen.queryByRole("img")).toBeNull();
  expect(alerted()).toBe("The picture could not be loaded.");
  await tap("Try again");
  expect(document.activeElement?.textContent).toBe("Picture 1 of 2");
  loaded();
  expect(button("Start recording")).toBeDefined();
  fireEvent.error(picture());
  await tap("Skip this picture");
  fireEvent.error(picture());
  await tap("Skip this picture");
  expect(done).toHaveBeenCalledExactlyOnceWith([]);
});

test("a picture that is slow says so, and can be asked again or skipped", async () => {
  open();
  const first = picture();
  expect(screen.getByText("Loading…")).toBeDefined();
  await wait(10);
  expect(alerted()).toBe("The picture is taking a long time.");
  expect(screen.queryByText("Loading…")).toBeNull();
  await tap("Try again");
  expect(picture()).not.toBe(first);
  expect(picture().getAttribute("src")).toBe("/images/speaking/1.webp?again=1");
  expect(screen.getByText("Loading…")).toBeDefined();
  await wait(10);
  // It may still come.
  loaded();
  expect(button("Start recording")).toBeDefined();
  await tap("Start recording");
  await wait(1);
  await tap("Done");
  await tap("Next picture");
  expect(picture().getAttribute("src")).toBe("/images/speaking/2.webp");
  await wait(10);
  await tap("Skip this picture");
});

test("trouble with a picture is said, and can be put right", async () => {
  mic.refusal = "NotAllowedError";
  open();
  loaded();
  await tap("Start recording");
  expect(alerted()).toContain("Microphone access is off.");
  mic.refusal = null;
  await tap("Record again");
  expect(status()).toBe("Recording");
});
