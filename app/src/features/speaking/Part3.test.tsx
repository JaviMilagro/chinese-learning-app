// Part 3 of HSK Speaking, answer the questions (docs/test-me-speaking.md §3.1).

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "../../data/api";
import { button, tap } from "../../lib/test-media";
import {
  show,
  answers,
  wait,
  startFakes,
  stopFakes,
  secondTap,
  type FakeMicrophone,
} from "./fake-microphone";
import { ANSWER_SECONDS, Part3, PREPARE_SECONDS } from "./Part3";
import type { Answer } from "./useAnswers";
import type { Send } from "./useRecording";

const QUESTIONS = [
  { id: "set/S3/1", hanzi: "你喜欢什么？" },
  { id: "set/S3/2", hanzi: "你为什么喜欢？" },
];

let mic: FakeMicrophone;
beforeEach(() => {
  mic = startFakes();
});
afterEach(stopFakes);

const status = () => document.querySelector("p[role=status]")?.textContent;
const clock = () => screen.queryByRole("timer")?.textContent;

const open = (send: Send = answers()) => {
  const done = vi.fn<(all: Answer[]) => void>();
  render(
    <Part3
      level={3}
      items={QUESTIONS}
      send={send}
      onDone={done}
      onBack={() => undefined}
    />,
  );
  return done;
};
const given = [
  { text: "好", uncertain: [] },
  { text: "好", uncertain: [] },
];

test("a question is prepared for 3 minutes with notes, then answered", async () => {
  const send = answers();
  const done = open(send);
  expect(screen.getByRole("heading").textContent).toBe("Answer questions");
  expect(screen.getByText("你喜欢什么？").lang).toBe("zh-CN");
  expect(clock()).toBe("3:00");
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "天气" } });
  await wait(PREPARE_SECONDS - 31);
  expect(screen.getByRole("timer").dataset.warning).toBeUndefined();
  await wait(1);
  expect(screen.getByRole("timer").dataset.warning).toBe("1");
  await wait(20);
  expect(screen.getByRole("timer").dataset.warning).toBe("2");
  // No microphone is held while preparing.
  expect([mic.asked.length, mic.open]).toEqual([0, 0]);
  await wait(10);
  // The answer begins by itself, with one clock and the notes still there.
  expect(status()).toBe("Recording");
  expect(screen.getAllByRole("timer")).toHaveLength(1);
  expect(clock()).toBe("1:30");
  expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("天气");
  await wait(ANSWER_SECONDS);
  expect(send).toHaveBeenCalledOnce();
  expect(screen.queryByRole("textbox")).toBeNull();

  await tap("Next question");
  expect(clock()).toBe("3:00");
  expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("");
  // Early is allowed, and the preparing ends there.
  await secondTap("Start answer");
  expect(mic.asked).toHaveLength(1);
  await tap("Start answer");
  expect(status()).toBe("Recording");
  await wait(1);
  await tap("Done");
  await wait(PREPARE_SECONDS);
  expect(send).toHaveBeenCalledTimes(2);
  expect(mic.asked).toHaveLength(2);
  await tap("Finish part 3");
  expect(done).toHaveBeenCalledExactlyOnceWith([
    { itemId: "set/S3/1", ...given[0] },
    { itemId: "set/S3/2", ...given[1] },
  ]);
});

const says = (text: string) => screen.queryByText(text) !== null;

test.each([
  [
    "in the background",
    async () => {
      show("hidden");
      await wait(PREPARE_SECONDS);
      show("visible");
    },
  ],
  [
    "after the page was out of view for a moment",
    async () => {
      show("hidden");
      show("visible");
      await wait(PREPARE_SECONDS);
    },
  ],
  [
    "while the device slept",
    async () => {
      // The clock moves on, and no timer runs meanwhile.
      vi.setSystemTime(Date.now() + 600_000);
      await wait(1);
    },
  ],
])("time to prepare that runs out %s records nothing", async (_, pass) => {
  open();
  await pass();
  expect(mic.asked).toHaveLength(0);
  expect(says("Time to answer.")).toBe(true);
  expect(clock()).toBeUndefined();
  await tap("Start answer");
  expect(status()).toBe("Recording");
  // The next question is prepared afresh.
  await wait(1);
  await tap("Done");
  await tap("Next question");
  expect(says("Prepare your answer.")).toBe(true);
  await wait(PREPARE_SECONDS);
  expect(status()).toBe("Recording");
});

test("the notes stay, with the focus in them, as the answer begins", async () => {
  mic.waits = true;
  open();
  const notes = screen.getByRole("textbox");
  notes.focus();
  await wait(PREPARE_SECONDS);
  expect(status()).toBe("Waiting for the microphone");
  expect(screen.getByRole("textbox")).toBe(notes);
  await mic.answer();
  expect(status()).toBe("Recording");
  expect(screen.getByRole("textbox")).toBe(notes);
  expect(document.activeElement).toBe(notes);
});

test("the focus is not pulled back from a tap on empty space", async () => {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  mic.refusal = "NotFoundError";
  open();
  await tap("Start answer");
  // The next question takes the pressed button away.
  await tap("Skip this question");
  expect(focus.mock.lastCall).toEqual([{ preventScroll: true }]);
  (document.activeElement as HTMLElement).blur();
  await wait(2);
  expect(document.activeElement).toBe(document.body);
  focus.mockRestore();
});

test("the focus goes to what is said when a button gives way", async () => {
  mic.waits = true;
  open();
  // A click in jsdom does not focus the button, as one in a browser does.
  button("Start answer").focus();
  await tap("Start answer");
  expect(document.activeElement?.textContent).toBe(
    "Waiting for the microphone",
  );
});

test("a question skipped or capped keeps the answers so far", async () => {
  const send = answers();
  const done = open(send);
  await tap("Start answer");
  await wait(1);
  await tap("Done");
  await tap("Next question");
  send.mockRejectedValue(new ApiError("cap_reached"));
  await tap("Start answer");
  await wait(1);
  await tap("Done");
  await tap("Finish practice");
  expect(done).toHaveBeenCalledExactlyOnceWith(
    [{ itemId: "set/S3/1", ...given[0] }],
    true,
  );
});

test("a question can be skipped out of trouble", async () => {
  mic.refusal = "NotFoundError";
  const done = open();
  const notes = screen.getByRole("textbox");
  await tap("Start answer");
  // The notes are still there in trouble, and the answer can be tried again.
  expect(screen.getByRole("textbox")).toBe(notes);
  mic.refusal = null;
  await tap("Record again");
  expect(status()).toBe("Recording");
  await tap("Done");
  mic.refusal = "NotFoundError";
  await tap("Skip this question");
  expect(clock()).toBe("3:00");
  await tap("Start answer");
  await tap("Skip this question");
  expect(done).toHaveBeenCalledExactlyOnceWith([]);
});

test("an answer that cannot be taken now ends the practice, and says why", async () => {
  const send = answers();
  const done = open(send);
  send.mockRejectedValue(new ApiError("not_available"));
  await tap("Start answer");
  await wait(1);
  await tap("Done");
  expect(document.body.textContent).toContain(
    "Your answer was not sent. HSK Speaking is not available now. The practice ends here.",
  );
  expect(screen.queryByRole("button", { name: "Send again" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Record again" })).toBeNull();
  await tap("Finish practice");
  expect(done).toHaveBeenCalledExactlyOnceWith([], "closed");
});
