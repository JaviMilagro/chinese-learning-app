// The questions of a clip and the review after them: docs/listening.md §3, §8.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import * as audio from "../../lib/audio";
import { EXAM_GAP_SEC, EXAM_QUESTION_LEAD_SEC } from "../../ui/useExamPlayback";
import { button, fakeMedia, tap } from "../../lib/test-media";
import { clipById, type Clip } from "./clips";
import { completed, open, shell } from "./testing";

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  media = fakeMedia();
  vi.spyOn(audio, "prefetchClips").mockResolvedValue();
});

const rest = clipById("hsk1-rest") as Clip;
const stored = () => shell.server.items(shell.me).get(`clip ${rest.id}`);
const heading = () => screen.getByRole("heading", { level: 1 });

// The option of a question to tap, the right one or another.
async function answer(number: number, right = true) {
  const question = rest.questions[number - 1];
  if (!question) throw new Error("no question");
  const pick = right ? question.correct : question.correct === 0 ? 1 : 0;
  const choices = screen.getByRole("group", { name: "Answer choices" });
  await act(async () => {
    const option = within(choices).getAllByRole("button")[pick];
    if (option) fireEvent.click(option);
    await Promise.resolve();
  });
}

async function start() {
  await open(1, `/listening/clip?clip=${rest.id}`);
  await screen.findByRole("heading", { level: 1 });
}
const questions = () =>
  tap(`Answer questions (${String(rest.questions.length)})`);

// Answers every question, missing those numbered, and opens the review.
async function through(...missed: number[]) {
  for (const number of [1, 2, 3]) {
    await answer(number, !missed.includes(number));
    await tap(number < 3 ? "Next question" : /^See results/);
  }
}

test("a first attempt with no help is rated easy", async () => {
  await start();
  await questions();
  expect(screen.getByText("QUESTIONS · HSK 1")).toBeInTheDocument();
  expect(heading()).toHaveFocus();
  expect(button("Skip to next question")).toBeInTheDocument();
  await answer(1);
  expect(screen.getByText("Correct!")).toBeInTheDocument();
  expect(stored()).toBeUndefined();
  await tap("Next question");
  await answer(2);
  await tap("Next question");
  await answer(3);
  await vi.waitFor(() => {
    expect(stored()).toMatchObject({ last_rating: "easy" });
  });
  await tap("See results & transcript (3 / 3)");
  expect(heading()).toHaveTextContent("Perfect listening!");
  expect(screen.getByText("Scheduled for review · due in 4 days"));
  expect(screen.queryByRole("group", { name: "Lines shown" })).toBeNull();
});

test("a miss is quoted, marked in the review and rated again", async () => {
  await start();
  await questions();
  await answer(1, false);
  expect(
    screen.getByText("Missed — listen closely to this phrase:"),
  ).toBeInTheDocument();
  await tap("Next question");
  await answer(2);
  await tap("Next question");
  await answer(3);
  await tap("See results & transcript (2 / 3)");
  expect(heading()).toHaveTextContent("Good listening!");
  expect(screen.getByText("1 phrase missed")).toBeInTheDocument();
  expect(screen.getByText("Added to Clips to review · due tomorrow"));
  expect(screen.getByText("Missed · Q1")).toBeInTheDocument();
  await tap("Missed (1)");
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  await tap("All (4)");
  expect(screen.getAllByRole("listitem")).toHaveLength(4);
  await vi.waitFor(() => {
    expect(stored()).toMatchObject({ last_rating: "again" });
  });
});

test("English is shown when asked, and a line is replayed", async () => {
  await start();
  await questions();
  await through();
  const [first] = rest.lines;
  expect(screen.queryByText(String(first?.english))).toBeNull();
  await tap("English");
  expect(screen.getByText(String(first?.english))).toBeInTheDocument();
  await tap("Replay line 1");
  expect(media.played.at(-1)).toBe(rest.audio.lines["1"]);
  expect(screen.getByText("Playing… · Line 1")).toBeInTheDocument();
  await tap("Stop replaying line 1");
  expect(screen.getByText("Tap speaker to replay")).toBeInTheDocument();
});

test("help taken before the last answer counts, after a way back", async () => {
  await start();
  await questions();
  await answer(1);
  await tap("Back to Player");
  for (const layer of ["Show Hanzi", "Add Pinyin", "Add English"])
    await tap(layer);
  await tap("Hide transcript");
  await questions();
  // The answer given stays given.
  expect(screen.getByText("Correct!")).toBeInTheDocument();
  await tap("Next question");
  await answer(2);
  await tap("Next question");
  await answer(3);
  await vi.waitFor(() => {
    expect(stored()).toMatchObject({ last_rating: "hard" });
  });
});

test("the clip heard slowly over a question is rated good", async () => {
  await start();
  await questions();
  await tap("Slow speed, 0.75×");
  await tap("Replay clip");
  expect(media.element.playbackRate).toBe(audio.SLOW_RATE);
  await through();
  await vi.waitFor(() => {
    expect(stored()).toMatchObject({ last_rating: "good" });
  });
});

test("a clip not yet due is practice: a full score stores nothing", async () => {
  completed(rest.id, {
    reps: 1,
    intervalDays: 30,
    lastRating: "good",
    dueAt: "2099-01-01T00:00:00+00:00",
  });
  await start();
  await questions();
  await through();
  expect(screen.getByText(/^Practice only · next review in \d+ days$/));
  expect(stored()).toMatchObject({ due_at: "2099-01-01T00:00:00+00:00" });
});

test("Listen again starts a new attempt, judged by the row by then", async () => {
  await start();
  await questions();
  await through();
  await vi.waitFor(() => {
    expect(stored()).toMatchObject({ reps: 1 });
  });
  await tap("Listen again");
  expect(screen.getByText("Transcript hidden")).toBeInTheDocument();
  await questions();
  expect(screen.queryByText("Correct!")).toBeNull();
  await through(1);
  // Rated easy a moment ago, so this one is practice.
  expect(screen.getByText("Practice only · due again today"));
  await vi.waitFor(() => {
    expect(stored()).toMatchObject({ last_rating: "easy", reps: 1 });
  });
});

test("a question can be skipped, the last too, and counts as missed", async () => {
  await start();
  await questions();
  await tap("Skip to next question");
  expect(heading()).toHaveFocus();
  await answer(2);
  await tap("Next question");
  // The second click of a double tap skips nothing.
  fireEvent.click(button("Skip and see results"), { detail: 2 });
  expect(stored()).toBeUndefined();
  await tap("Skip and see results");
  expect(heading()).toHaveTextContent("Listening review");
  expect(screen.getByText("2 phrases missed")).toBeInTheDocument();
  expect(screen.getByText("Skipped · Q1").parentElement).toHaveTextContent(
    "The answer is B, 饺子和米饭.",
  );
  // Its answer rests on two lines, and both are marked.
  expect(screen.getAllByText("Skipped · Q3")).toHaveLength(2);
  await vi.waitFor(() => {
    expect(stored()).toMatchObject({ last_rating: "again" });
  });
});

test("in practice a skipped question brings the clip forward", async () => {
  completed(rest.id, {
    reps: 1,
    intervalDays: 30,
    lastRating: "good",
    dueAt: "2099-01-01T00:00:00+00:00",
  });
  await start();
  await questions();
  await tap("Skip to next question");
  await answer(2);
  await tap("Next question");
  await answer(3);
  await tap("See results & transcript (2 / 3)");
  expect(screen.getByText("Practice only · due again today"));
  await vi.waitFor(() => {
    expect(stored()).not.toMatchObject({
      due_at: "2099-01-01T00:00:00+00:00",
    });
  });
  expect(stored()).toMatchObject({ last_rating: "good", reps: 1 });
});

test("All clips leads to the hub", async () => {
  await start();
  await questions();
  await through();
  await tap("All clips");
  await screen.findByRole("heading", { name: "Listening" });
});

test("in exam conditions the question is heard, not read", async () => {
  await start();
  const [first] = rest.questions;
  fireEvent.click(screen.getByRole("switch", { name: "Exam conditions" }));
  await questions();
  vi.useFakeTimers();
  expect(screen.queryByText(String(first?.promptZh))).toBeNull();
  expect(heading()).toHaveTextContent("Listen to the spoken question");
  expect(screen.getByText("2 plays left")).toBeInTheDocument();
  await tap("Start exam playback");
  const quiet = (seconds: number) =>
    act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
  media.end();
  expect(screen.getByText("Question next · play 1 of 2")).toBeInTheDocument();
  await quiet(EXAM_QUESTION_LEAD_SEC);
  expect(media.played.at(-1)).toBe(first?.spoken?.src);
  expect(screen.getByText("Question · play 1 of 2")).toBeInTheDocument();
  media.end();
  expect(screen.getByText("1 play left")).toBeInTheDocument();
  await quiet(EXAM_GAP_SEC);
  media.end();
  await quiet(EXAM_QUESTION_LEAD_SEC);
  media.end();
  expect(screen.getByText("0 plays left")).toBeInTheDocument();
  expect(button("Exam plays finished")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  // The next question has its own plays.
  await answer(1);
  await tap("Next question");
  expect(screen.getByText("2 plays left")).toBeInTheDocument();
  vi.useRealTimers();
});

test("an exam quiet of the player does not sound over the questions", async () => {
  await start();
  fireEvent.click(screen.getByRole("switch", { name: "Exam conditions" }));
  await tap("Start exam playback");
  vi.useFakeTimers();
  media.end();
  await questions();
  const before = media.played.length;
  await act(() => vi.advanceTimersByTimeAsync(EXAM_GAP_SEC * 2000));
  expect(media.played).toHaveLength(before);
  vi.useRealTimers();
});

test("the small player says when it waits for its file", async () => {
  await start();
  await questions();
  await tap("Replay clip");
  act(() => {
    media.element.dispatchEvent(new Event("waiting"));
  });
  expect(screen.getByText("Loading…")).toHaveAttribute("role", "status");
});

test("the exam's button keeps the focus while it plays", async () => {
  await start();
  fireEvent.click(screen.getByRole("switch", { name: "Exam conditions" }));
  await questions();
  const play = button("Start exam playback");
  play.focus();
  await tap("Start exam playback");
  expect(play).toHaveFocus();
  expect(play).toHaveAttribute("aria-disabled", "true");
  act(() => {
    media.element.dispatchEvent(new Event("waiting"));
  });
  expect(screen.getByText("Loading…")).toHaveAttribute("role", "status");
});

const toggle = () =>
  fireEvent.click(screen.getByRole("switch", { name: "Exam conditions" }));
const says = (text: string) => screen.getByText(text);
const wait = (seconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
// The clip, then the quiet before its question, then the question.
async function onePlay() {
  media.end();
  await wait(EXAM_QUESTION_LEAD_SEC);
  media.end();
}
async function examQuestions() {
  await start();
  toggle();
  await questions();
}

test("leaving the step holds the plays and gives none back", async () => {
  await examQuestions();
  vi.useFakeTimers();
  await tap("Start exam playback");
  // Left before anything was heard: no play is used.
  await tap("Back to Player");
  expect(media.paused).toBe(true);
  await questions();
  says("2 plays left");
  says("Interrupted · tap play to go on");
  await tap("Go on with the clip");
  media.reach(2);
  media.end();
  // Left in the quiet, which waits.
  await tap("Back to Player");
  const before = media.played.length;
  await wait(EXAM_GAP_SEC * 2);
  expect(media.played).toHaveLength(before);
  await questions();
  says("1 play left");
  await tap("Go on with the clip");
  await wait(EXAM_QUESTION_LEAD_SEC);
  media.end();
  await wait(EXAM_GAP_SEC);
  await onePlay();
  await tap("Back to Player");
  await questions();
  says("0 plays left");
  expect(button("Exam plays finished")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  // Switching the exam off and on is a new start.
  await tap("Back to Player");
  toggle();
  toggle();
  await questions();
  says("2 plays left");
});

test("another clip taking the sound leaves a held play to go on", async () => {
  await examQuestions();
  vi.useFakeTimers();
  await tap("Start exam playback");
  await tap("Back to Player");
  // The first step takes the one audio element.
  await tap("Start exam playback");
  await questions();
  says("Interrupted · tap play to go on");
  says("2 plays left");
});

test("the first step's plays are not given back either", async () => {
  await start();
  toggle();
  vi.useFakeTimers();
  await tap("Start exam playback");
  media.reach(2);
  media.end();
  await questions();
  await tap("Back to Player");
  says("Interrupted · tap play to go on");
});

test("a play that was not heard is still to come", async () => {
  await examQuestions();
  vi.useFakeTimers();
  await tap("Start exam playback");
  media.fail();
  says("Could not play · tap play to try again");
  says("2 plays left");
  await tap("Start exam playback");
  await onePlay();
  media.play.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
  await wait(EXAM_GAP_SEC);
  says("Interrupted · tap play to go on");
  says("1 play left");
});

test.each(["Next question", "Skip to next question"])(
  "%s gives plays again where no question is spoken",
  async (way) => {
    const spoken = rest.questions.map((question) => question.spoken);
    const set = (values: typeof spoken) => {
      rest.questions.forEach((question, i) => {
        Object.assign(question, { spoken: values[i] });
      });
    };
    set(spoken.map(() => undefined));
    onTestFinished(() => {
      set(spoken);
    });
    await examQuestions();
    await tap("Start exam playback");
    media.end();
    says("1 play left");
    if (way === "Next question") await answer(1);
    await tap(way);
    says("2 plays left");
    // Nor is anything left over for a new attempt.
    await tap("Skip to next question");
    await tap("Start exam playback");
    media.end();
    await answer(3);
    await tap(/^See results/);
    await tap("Listen again");
    await questions();
    says("2 plays left");
  },
);

test("HSK 1 shows pinyin over the prompt and the options, exam or not", async () => {
  await start();
  await questions();
  const [first] = rest.questions;
  const prompt = says(String(first?.promptPinyin));
  expect(
    prompt.compareDocumentPosition(heading()) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  says(String(first?.options[0]?.pinyin));
  await tap("Back to Player");
  toggle();
  await questions();
  expect(screen.queryByText(String(first?.promptPinyin))).toBeNull();
  says(String(first?.options[0]?.pinyin));
});

test("an answer locks the options, marks them and explains", async () => {
  await start();
  await questions();
  await answer(1, false);
  const [first] = rest.questions;
  const options = () =>
    within(screen.getByRole("group", { name: "Answer choices" })).getAllByRole(
      "button",
    );
  const marks = options().map((option) => option.getAttribute("data-mark"));
  expect(marks[first?.correct ?? -1]).toBe("correct");
  expect(marks.filter((mark) => mark === "wrong")).toHaveLength(1);
  for (const option of options())
    expect(option).toHaveAttribute("aria-disabled", "true");
  const card = says("Missed — listen closely to this phrase:").parentElement;
  expect(card).toHaveTextContent(String(first?.grammarSummary));
  expect(card).toHaveTextContent(String(first?.explanation));
});

test.each(["Next question", "Skip to next question", "Back to Player"])(
  "%s stops the clip",
  async (way) => {
    await start();
    await questions();
    if (way === "Next question") await answer(1);
    await tap("Replay clip");
    expect(media.paused).toBe(false);
    await tap(way);
    expect(media.paused).toBe(true);
  },
);

test("the clip stops for the questions and for the results", async () => {
  await start();
  await tap("Play clip");
  await questions();
  expect(media.paused).toBe(true);
  await answer(1);
  await tap("Next question");
  await answer(2);
  await tap("Next question");
  await answer(3);
  await tap("Replay clip");
  await tap(/^See results/);
  expect(media.paused).toBe(true);
});

test("a teaching question is read in exam conditions too", async () => {
  const cafe = clipById("hsk3-dialogue-cafe") as Clip;
  await open(3, `/listening/clip?clip=${cafe.id}`);
  await screen.findByRole("heading", { level: 1 });
  toggle();
  await tap(`Answer questions (${String(cafe.questions.length)})`);
  await tap("Skip to next question");
  await tap("Skip to next question");
  expect(heading()).toHaveTextContent(String(cafe.questions[2]?.promptEn));
});

test("Listen again hides the text and starts at the beginning", async () => {
  await start();
  await tap("Show Hanzi");
  await tap("Play clip");
  media.reach(5);
  await tap("Pause clip");
  await questions();
  await through();
  await tap("Listen again");
  says("Transcript hidden");
  says("Ready to play");
  expect(screen.queryByText("0:05")).toBeNull();
  await tap("Play clip");
  expect(media.element.currentTime).toBe(0);
});

test("Listen again gives the first step its exam plays", async () => {
  await start();
  toggle();
  vi.useFakeTimers();
  await tap("Start exam playback");
  media.end();
  await wait(EXAM_GAP_SEC);
  media.end();
  await questions();
  await through();
  await tap("Listen again");
  says("Tap play · plays twice, no pause");
});

test("a file that never sounded is not heard slowly", async () => {
  await start();
  await tap("Slow speed, 0.75×");
  // As a browser does: it reads as playing until the file is found missing.
  media.play.mockImplementationOnce(function (this: HTMLMediaElement) {
    media.element = this;
    media.paused = false;
    this.dispatchEvent(new Event("play"));
    return Promise.reject(new DOMException("", "NotSupportedError"));
  });
  await tap("Play clip");
  await questions();
  await through();
  await vi.waitFor(() => {
    expect(stored()).toMatchObject({ last_rating: "easy" });
  });
});

test("the exam's plays stop for the results", async () => {
  await examQuestions();
  await answer(1);
  await tap("Next question");
  await answer(2);
  await tap("Next question");
  await tap("Start exam playback");
  await answer(3);
  await tap(/^See results/);
  expect(media.paused).toBe(true);
});

test("0.75× resumed after a pause while loading is heard slowly", async () => {
  await start();
  await tap("Slow speed, 0.75×");
  // As a browser does: a pause while the file loads rejects the start.
  let cutOff: (reason: DOMException) => void = () => undefined;
  media.play.mockImplementationOnce(function (this: HTMLMediaElement) {
    media.element = this;
    media.paused = false;
    this.dispatchEvent(new Event("play"));
    return new Promise((_, reject) => {
      cutOff = reject;
    });
  });
  await tap("Play clip");
  await tap("Pause clip");
  await act(async () => {
    cutOff(new DOMException("", "AbortError"));
    await Promise.resolve();
  });
  await tap("Play clip");
  await questions();
  await through();
  await vi.waitFor(() => {
    expect(stored()).toMatchObject({ last_rating: "good" });
  });
});

test.each(["Next question", "Skip to next question"])(
  "%s starts the clip over, at the same speed",
  async (way) => {
    await start();
    await questions();
    await tap("Slow speed, 0.75×");
    await tap("Replay clip");
    media.reach(5);
    await tap("Pause clip replay");
    if (way === "Next question") await answer(1);
    await tap(way);
    expect(screen.getByText(/^Tap to replay clip/)).toBeInTheDocument();
    expect(button("Slow speed, 0.75×")).toHaveAttribute("aria-pressed", "true");
    await tap("Replay clip");
    expect(media.element.currentTime).toBe(0);
    await tap("Back to Player");
    expect(
      screen.getByRole("switch", { name: "Exam conditions" }),
    ).not.toBeChecked();
  },
);

test("a skip in Exam conditions leaves them on", async () => {
  await examQuestions();
  await tap("Skip to next question");
  await tap("Back to Player");
  expect(screen.getByRole("switch", { name: "Exam conditions" })).toBeChecked();
});
