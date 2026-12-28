// Part 1 of HSK Speaking, listen and repeat (docs/test-me-speaking.md §3.1).

import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "../../data/api";
import { button, fakeMedia, tap } from "../../lib/test-media";
import {
  show,
  answers,
  wait,
  startFakes,
  stopFakes,
  secondTap,
  type FakeMicrophone,
} from "./fake-microphone";
import { Part1, REPEAT_SECONDS } from "./Part1";
import type { Answer } from "./useAnswers";
import { FULL_BYTES, type Heard, type Send } from "./useRecording";

const ITEMS = [
  { id: "set/S1/1", audio: "rep1.mp4" },
  { id: "set/S1/2", audio: "rep2.mp4" },
];

let mic: FakeMicrophone;
let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  mic = startFakes();
  media = fakeMedia();
});
afterEach(() => {
  vi.restoreAllMocks();
  stopFakes();
});

const heard = (text: string): Heard => ({ text, uncertain: [] });

const open = (send: Send = answers("你好")) => {
  const done = vi.fn<(all: Answer[]) => void>();
  const screenIs = render(
    <Part1
      level={3}
      items={ITEMS}
      send={send}
      onDone={done}
      onBack={() => undefined}
    />,
  );
  return { done, ...screenIs };
};
// The clock has a status of its own.
const status = () => document.querySelector("p[role=status]")?.textContent;
// The sentence's number in the header.
const at = (n: number) => screen.queryByText(`${String(n)} of 2`) !== null;
const says = (text: string) =>
  screen.queryByText(text, { exact: false }) !== null;
// The message that has the focus, so that it is read out.
const alerted = () => document.activeElement?.textContent;
// Plays the sentence to its end, so that the answer is being recorded.
const listen = async () => {
  await tap("Play sentence");
  media.end();
  await wait(0);
};
const say = async (seconds = 1) => {
  await wait(seconds);
  await tap("Done");
};
test("each sentence is heard once, said again, and sent as text", async () => {
  const send = answers("你好");
  const { done } = open(send);
  expect(screen.getByRole("heading").textContent).toBe("Listen & repeat");
  expect(document.title).toContain("HSK 3 Speaking · Part 1");
  expect(at(1)).toBe(true);

  await tap("Play sentence");
  // Open before the sentence ends, so that no first syllable is lost.
  expect(mic.open).toBe(1);
  expect(status()).toBe("Listen");
  expect(send).not.toHaveBeenCalled();
  media.end();
  await wait(0);
  expect(status()).toBe("Recording");
  expect(document.activeElement).toBe(button("Done"));
  await wait(0.1);
  expect(screen.getByRole("meter").getAttribute("value")).toBe("1");

  await say();
  expect(status()).toBe("Answer sent");
  expect(mic.open).toBe(0);
  expect(send.mock.lastCall?.[0]).toMatchObject({
    size: 100,
    type: "audio/webm;codecs=opus",
  });
  expect(document.activeElement).toBe(button("Next sentence"));
  await tap("Next sentence");

  expect(status()).toBe("Sentence 2 of 2");
  expect(document.activeElement?.textContent).toBe("Sentence 2 of 2");
  await listen();
  await say();
  await tap("Finish part 1");
  expect(done).toHaveBeenCalledExactlyOnceWith([
    { itemId: "set/S1/1", text: "你好", uncertain: [] },
    { itemId: "set/S1/2", text: "你好", uncertain: [] },
  ]);
  expect(media.played).toEqual(["rep1.mp4", "rep2.mp4"]);
});

test("the clock warns at 5 and 3 seconds, and ends the recording", async () => {
  const send = answers("你好");
  open(send);
  await listen();
  const warning = () => screen.getByRole("timer").dataset.warning;
  await wait(REPEAT_SECONDS - 6);
  expect(warning()).toBeUndefined();
  await wait(1);
  expect(warning()).toBe("1");
  await wait(2);
  expect(warning()).toBe("2");
  expect(send).not.toHaveBeenCalled();
  await wait(3);
  expect(send).toHaveBeenCalledOnce();
});

test.each([
  ["nothing was recorded", { bytes: 0 }],
  ["no words came back", {}],
])("says it when %s, and records again", async (_, change) => {
  Object.assign(mic, change);
  const send = answers("");
  open(send);
  await listen();
  await say();
  expect(alerted()).toBe("We heard nothing.");
  mic.bytes = 100;
  send.mockResolvedValue(heard("好"));
  await tap("Record again");
  // The sentence is not heard again.
  expect(status()).toBe("Recording");
  expect(media.played).toHaveLength(1);
  await say();
  expect(status()).toBe("Answer sent");
});

test("a second tap presses none of the buttons that took its place", async () => {
  mic.loudness = 0.001;
  const send = answers().mockRejectedValueOnce(new Error("offline"));
  open(send);
  await secondTap("Play sentence");
  expect(mic.asked).toHaveLength(0);
  await listen();
  await wait(1);
  await secondTap("Done");
  expect(status()).toBe("Recording");
  await tap("Done");
  expect(alerted()).toBe("That was very quiet.");
  await secondTap("Send it anyway");
  await secondTap("Record again");
  await secondTap("Skip this sentence");
  expect(send).not.toHaveBeenCalled();
  expect(at(1)).toBe(true);
  expect(mic.open).toBe(0);
  await tap("Send it anyway");
  expect(alerted()).toBe("Your answer was not sent.");
  await secondTap("Send again");
  expect(send).toHaveBeenCalledOnce();
  await tap("Send again");
  expect(send.mock.calls[1]?.[0]).toBe(send.mock.calls[0]?.[0]);
  await secondTap("Next sentence");
  expect(at(1)).toBe(true);
});

test("at the day's limit the part ends, with what was answered", async () => {
  const send = answers("你好");
  const { done } = open(send);
  await listen();
  await say();
  await tap("Next sentence");
  const resets = "2026-12-28T00:00:00Z";
  send.mockRejectedValue(new ApiError("cap_reached", resets));
  await listen();
  await say();
  // Europe/Madrid, as the tests run.
  expect(alerted()).toBe(
    "Today's limit for HSK Speaking is used up. It opens again at 01:00. The practice ends here.",
  );
  expect(screen.queryByRole("button", { name: /again|Skip/ })).toBeNull();
  await secondTap("Finish practice");
  expect(done).not.toHaveBeenCalled();
  await tap("Finish practice");
  expect(done).toHaveBeenCalledExactlyOnceWith(
    [{ itemId: "set/S1/1", text: "你好", uncertain: [] }],
    true,
  );
});

test("a recording that fills up says so, and is kept", async () => {
  const send = answers("你好");
  open(send);
  mic.rate = FULL_BYTES / 2;
  await listen();
  await wait(2);
  expect(alerted()).toBe("That is as long as a recording can be.");
  expect(send).not.toHaveBeenCalled();
  await tap("Send it anyway");
  expect(status()).toBe("Answer sent");
});

test("a limit with no time still says when to come back", async () => {
  open(answers("你好").mockRejectedValue(new ApiError("cap_reached")));
  await listen();
  await say();
  expect(says("Try again later.")).toBe(true);
});

test.each([
  ["NotAllowedError", "Microphone access is off."],
  ["NotFoundError", "No microphone was found."],
  ["NotReadableError", "The microphone is busy."],
])("with %s nothing plays until it is put right", async (name, said) => {
  mic.refusal = name;
  open();
  await tap("Play sentence");
  expect(alerted()).toContain(said);
  const first = document.activeElement;
  // A second refusal is said again.
  await tap("Try again");
  expect(alerted()).toContain(said);
  expect(document.activeElement).not.toBe(first);
  expect(media.played).toEqual([]);
  mic.refusal = null;
  await tap("Try again");
  expect(status()).toBe("Listen");
});

test("a browser that cannot record says so, and can skip on", async () => {
  vi.stubGlobal("MediaRecorder", undefined);
  const { done } = open();
  await tap("Play sentence");
  expect(alerted()).toContain("This browser cannot record.");
  await tap("Skip this sentence");
  await tap("Play sentence");
  await tap("Skip this sentence");
  expect(done).toHaveBeenCalledExactlyOnceWith([]);
});

test("waiting for the microphone is said, and can be skipped", async () => {
  mic.waits = true;
  open();
  await tap("Play sentence");
  expect(status()).toBe("Waiting for the microphone");
  expect(screen.queryByRole("button", { name: "Play sentence" })).toBeNull();
  await tap("Skip this sentence");
  await mic.answer();
  expect(mic.open).toBe(0);
  expect(media.played).toEqual([]);
});

test("a sentence that cannot be played holds no microphone", async () => {
  open();
  await tap("Play sentence");
  media.fail();
  await wait(0);
  expect(mic.open).toBe(0);
  expect(alerted()).toBe("The sentence could not be played.");
  await tap("Try again");
  expect(status()).toBe("Listen");
  media.fail();
  await wait(0);
  await tap("Skip this sentence");
  expect(at(2)).toBe(true);
  // The next one carries no old message, and the focus is on its number.
  expect(says("could not be played")).toBe(false);
  expect(document.activeElement?.textContent).toBe("Sentence 2 of 2");
});

test("a sound the browser will not start holds no microphone", async () => {
  media.play.mockImplementationOnce(() =>
    Promise.reject(new DOMException("", "NotAllowedError")),
  );
  open();
  await tap("Play sentence");
  await wait(0);
  expect(mic.open).toBe(0);
  expect(alerted()).toBe("The sentence could not be played.");
  await tap("Try again");
  media.end();
  await wait(0);
  expect(status()).toBe("Recording");
});

test.each([
  ["another sound", 2, "The sentence was cut off."],
  ["a pause before any of it sounded", 0, "The sentence could not be played."],
  ["the background", 2, "You left while the sentence was playing."],
])(
  "a sentence stopped by %s is said so and played whole again",
  async (by, heard, words) => {
    open();
    await tap("Play sentence");
    media.reach(heard);
    if (by === "the background") show("hidden");
    else media.interrupt();
    await wait(0);
    expect(mic.open).toBe(0);
    expect(alerted()).toBe(words);
    show("visible");
    await tap(heard ? "Play sentence" : "Try again");
    media.end();
    await wait(0);
    expect(media.element.currentTime).toBe(0);
    expect(status()).toBe("Recording");
  },
);

// A browser renders between the player's listener and any other: the screen
// must not need one of its own.
test("a sentence stopped by leaving says so before any other hears it", async () => {
  open();
  await tap("Play sentence");
  media.reach(2);
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => "hidden",
  });
  media.interrupt();
  await wait(0);
  expect(alerted()).toBe("You left while the sentence was playing.");
});

test("skipping a sentence that was stopped leaves no message behind", async () => {
  open();
  await tap("Play sentence");
  media.reach(2);
  media.interrupt();
  await wait(0);
  await tap("Skip this sentence");
  expect(at(2)).toBe(true);
  expect(says("The sentence was cut off.")).toBe(false);
});

test("a permission given after the app was left records nothing", async () => {
  mic.waits = true;
  open();
  await tap("Play sentence");
  show("hidden");
  await mic.answer();
  show("visible");
  expect(mic.open).toBe(0);
  expect(media.played).toEqual([]);
  mic.waits = false;
  await tap("Try again");
  media.end();
  await wait(0);
  expect(status()).toBe("Recording");
});

test("leaving the app while recording says why it stopped", async () => {
  const send = answers("你好");
  open(send);
  await listen();
  await wait(1);
  show("hidden");
  show("visible");
  expect(alerted()).toBe("Recording stopped because you left the app.");
  expect(send).not.toHaveBeenCalled();
  expect(button("Send it anyway")).toBeDefined();
  expect(button("Record again")).toBeDefined();
});

test("a microphone lost while the sentence plays is said at once", async () => {
  const { done } = open();
  await tap("Play sentence");
  mic.take();
  await wait(0);
  expect(alerted()).toBe("The microphone stopped.");
  expect(media.paused).toBe(true);
  await tap("Try again");
  media.end();
  await wait(0);
  expect(status()).toBe("Recording");
  expect(done).not.toHaveBeenCalled();
});

test("a microphone lost unannounced leaves the screen and answers", async () => {
  const { done } = open();
  await listen();
  await say();
  await tap("Next sentence");
  await tap("Play sentence");
  mic.take(false);
  media.end();
  await wait(0);
  expect(alerted()).toBe("The microphone stopped.");
  await tap("Skip this sentence");
  expect(done).toHaveBeenCalledExactlyOnceWith([
    { itemId: "set/S1/1", text: "你好", uncertain: [] },
  ]);
});

test("leaving lets the microphone go and sends nothing", async () => {
  const send = answers("你好");
  const { unmount } = open(send);
  await listen();
  unmount();
  await wait(REPEAT_SECONDS);
  expect(mic.open).toBe(0);
  expect(send).not.toHaveBeenCalled();
});
