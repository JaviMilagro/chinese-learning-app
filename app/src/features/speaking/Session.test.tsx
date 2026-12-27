// One practice of HSK Speaking, its three parts in a row
// (docs/test-me-speaking.md §1, §2).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "../../data/api";
import type { SpeakingSet } from "../../lib/content-types";
import { button, fakeMedia, tap } from "../../lib/test-media";
import { answers, startFakes, stopFakes, wait } from "./fake-microphone";
import { standInForDialog } from "../../ui/test-dialog";
import { Session, type Attempt } from "./Session";
import type { Send } from "./useRecording";

const SET: SpeakingSet = {
  setId: "set",
  level: 3,
  repeat: [
    {
      id: "set/S1/1",
      hanzi: "你好。",
      pinyin: "Nǐ hǎo.",
      grammarIds: ["G3-001"],
      audio: "rep1.mp4",
    },
  ],
  pictures: [{ id: "set/S2/1", image: "speaking/1.webp", alt: "A picture." }],
  questions: [{ id: "set/S3/1", hanzi: "你喜欢什么？" }],
};

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  startFakes();
  media = fakeMedia();
  standInForDialog();
  window.history.replaceState({ idx: 0 }, "", "/test/speaking");
});
afterEach(() => {
  vi.restoreAllMocks();
  stopFakes();
});

const open = (send: Send = answers()) => {
  const feedback = vi.fn((attempt: Attempt) => (
    <p>Feedback on {attempt.answers.length}</p>
  ));
  render(
    <BrowserRouter>
      <Routes>
        <Route
          path="/test/speaking"
          element={<Session set={SET} send={send} feedback={feedback} />}
        />
        <Route path="*" element={<p>Left</p>} />
      </Routes>
    </BrowserRouter>,
  );
  return feedback;
};
const says = (text: string) => screen.queryByText(text) !== null;
const step = () =>
  document.querySelector('[aria-current="step"]')?.textContent ?? null;
const back = async () => {
  await act(async () => {
    window.history.back();
    await vi.advanceTimersByTimeAsync(50);
  });
};
const press = async (name: string) => {
  await tap(name);
  await wait(0.05);
};
// A dangerous answer takes only a press made once it could be read.
const leaveIt = async () => {
  await wait(1);
  fireEvent.pointerDown(button("Leave"));
  await press("Leave");
};
const sentence = async () => {
  await press("Play sentence");
  media.end();
  await wait(1);
  await press("Done");
  await press("Finish part 1");
};
const picture = async () => {
  fireEvent.load(screen.getByRole("img"));
  await press("Start recording");
  await wait(1);
  await press("Done");
  await press("Finish part 2");
};
const question = async () => {
  await press("Start answer");
  await wait(1);
  await press("Done");
  await press("Finish part 3");
};

test("the three parts follow, and their answers go to the feedback", async () => {
  const feedback = open();
  expect(says("Reloading the page loses this practice.")).toBe(true);
  expect(says("Three parts, about 15 minutes.")).toBe(true);
  expect(step()).toBeNull();
  await press("Start");
  expect(step()).toBe("Part 1: Listen & repeat");
  await sentence();
  expect(step()).toBe("Part 2: Describe a picture");
  await picture();
  expect(step()).toBe("Part 3: Answer questions");
  await question();
  expect(says("Feedback on 3")).toBe(true);
  expect(feedback.mock.lastCall?.[0]).toMatchObject({
    level: 3,
    setId: "set",
    answers: ["set/S1/1", "set/S2/1", "set/S3/1"].map((itemId) => ({
      itemId,
      text: "好",
      uncertain: [],
    })),
  });
  // The practice is over: Back is not held any more.
  expect(window.history.state).not.toHaveProperty("speaking");
});

test("skipped and unsent answers do not stop it; nothing gives no feedback", async () => {
  const feedback = open(answers().mockRejectedValue(new Error("offline")));
  await press("Start");
  await press("Play sentence");
  media.end();
  await wait(1);
  await press("Done");
  await press("Skip this sentence");
  fireEvent.error(screen.getByRole("img"));
  await press("Skip this picture");
  await press("Start answer");
  await wait(1);
  await press("Done");
  await press("Skip this question");
  expect(
    says("No answer was recorded, so there is nothing to give feedback on."),
  ).toBe(true);
  expect(feedback).not.toHaveBeenCalled();
  await press("Back to Test Me");
  expect(says("Left")).toBe(true);
});

test.each([
  [1, "Feedback on 1"],
  [0, "Today's limit for recordings is used up, and no answer was recorded."],
])(
  "the day's limit after %i answers ends the practice with them",
  async (before, then) => {
    const send = answers();
    if (!before) send.mockRejectedValue(new ApiError("cap_reached"));
    open(send);
    await press("Start");
    if (before) {
      await sentence();
      send.mockRejectedValue(new ApiError("cap_reached"));
    } else {
      await press("Play sentence");
      media.end();
      await wait(1);
      await press("Done");
      await press("Finish part 1");
    }
    if (before) {
      fireEvent.load(screen.getByRole("img"));
      await press("Start recording");
      await wait(1);
      await press("Done");
      await press("Finish part 2");
    }
    expect(says(then)).toBe(true);
  },
);

test("Back asks once; staying keeps the practice, leaving loses it", async () => {
  open();
  await press("Start");
  await back();
  expect(says("Your answers will be lost.")).toBe(true);
  await press("Cancel");
  expect(step()).toBe("Part 1: Listen & repeat");
  // It is asked again the next time.
  await back();
  await leaveIt();
  expect(says("Left")).toBe(true);
});

test("the header's arrow asks too", async () => {
  open();
  await press("Start");
  await press("Back to Test Me");
  expect(says("Your answers will be lost.")).toBe(true);
  await leaveIt();
  expect(says("Left")).toBe(true);
});

test("before it begins, Back leaves without a question", async () => {
  open();
  await press("Back to Test Me");
  expect(says("Left")).toBe(true);
});
