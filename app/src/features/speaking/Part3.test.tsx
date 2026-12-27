// Part 3 of HSK Speaking, answer the questions (docs/test-me-speaking.md §3.1).

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "../../data/api";
import { tap } from "../../lib/test-media";
import {
  show,
  answers,
  wait,
  startFakes,
  stopFakes,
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
  await wait(PREPARE_SECONDS - 30);
  expect(screen.getByRole("timer").dataset.warning).toBe("1");
  // No microphone is held while preparing.
  expect([mic.asked.length, mic.open]).toEqual([0, 0]);
  await wait(30);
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

test("time to prepare that runs out in the background records nothing", async () => {
  open();
  show("hidden");
  await wait(PREPARE_SECONDS);
  show("visible");
  expect(mic.asked).toHaveLength(0);
  expect(clock()).toBe("0:00");
  await tap("Start answer");
  expect(status()).toBe("Recording");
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
  await tap("Finish part 3");
  expect(done).toHaveBeenCalledExactlyOnceWith([
    { itemId: "set/S3/1", ...given[0] },
  ]);
});

test("a question can be skipped out of trouble", async () => {
  mic.refusal = "NotFoundError";
  const done = open();
  await tap("Start answer");
  await tap("Skip this question");
  expect(clock()).toBe("3:00");
  await tap("Start answer");
  await tap("Skip this question");
  expect(done).toHaveBeenCalledExactlyOnceWith([]);
});
