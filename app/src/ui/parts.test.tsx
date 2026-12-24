// The components of docs/code-standards.md §1 that words and quizzes use.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { SLOW_RATE } from "../lib/audio";
import { AudioButton } from "./AudioButton";
import { LevelBadge } from "./LevelBadge";
import { LevelPicker } from "./LevelPicker";
import { QuizOption } from "./QuizOption";
import { RatingBar } from "./RatingBar";
import { RatingPill } from "./RatingPill";
import { StatusTag } from "./StatusTag";
import { WordRow } from "./WordRow";

afterEach(() => {
  vi.restoreAllMocks();
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });

// docs/code-standards.md §1: LevelPicker offers levels.selectable(profile).
test("a level picker offers the levels the learner can pick", () => {
  const picked = vi.fn();
  render(<LevelPicker highestUnlockedLevel={2} value={1} onChange={picked} />);
  const list = screen.getByRole("combobox", { name: "HSK level" });
  expect(
    screen.getAllByRole("option").map((option) => option.textContent),
  ).toEqual(["HSK 1", "HSK 2"]);
  fireEvent.change(list, { target: { value: "2" } });
  expect(picked).toHaveBeenCalledWith(2);
});

// docs/contracts/app.md, Levels: labels come from lib/levels.
test("badges and tags say in words what their colour says", () => {
  render(
    <>
      <LevelBadge level={7} />
      <StatusTag status="due" />
      <RatingPill rating="easy" />
    </>,
  );
  for (const text of ["HSK 7–9", "Due", "Easy"])
    expect(screen.getByText(text)).toBeTruthy();
});

// docs/srs.md and docs/vocabulary.md: the four ratings with their intervals.
test("a rating bar says when each answer brings the word back", () => {
  const rated = vi.fn();
  render(
    <RatingBar
      days={{ again: 1, hard: 2, good: 6, easy: 15 }}
      onRate={rated}
    />,
  );
  fireEvent.click(button("Again tomorrow"));
  fireEvent.click(button("Easy in 15 days"));
  expect(rated.mock.calls).toEqual([["again"], ["easy"]]);
});

// docs/vocabulary.md, Browse: a row with its own open and audio buttons.
test("a word row opens its word only when it can", () => {
  const opened = vi.fn();
  render(
    <>
      <WordRow word="学" pinyin="xué" meaning="to study" onOpen={opened} />
      <WordRow
        word="写"
        pinyin="xiě"
        meaning="to write"
        trailing={<StatusTag status="new" />}
      />
    </>,
  );
  fireEvent.click(button("学 xué to study"));
  expect(opened).toHaveBeenCalledOnce();
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.getByText("写").getAttribute("lang")).toBe("zh-CN");
});

// docs/code-standards.md §1: QuizOption, correct and wrong states.
test("a quiz option is picked once and says how it was marked", () => {
  const picked = vi.fn();
  const { rerender } = render(
    <QuizOption letter="A" text="学" chinese chosen={false} onPick={picked} />,
  );
  fireEvent.click(button("A 学"));
  expect(picked).toHaveBeenCalledOnce();
  rerender(
    <QuizOption
      letter="A"
      text="学"
      pinyin="xué"
      meta="to study"
      chosen
      mark="wrong"
    />,
  );
  const answered = button(/Wrong$/);
  expect(answered.getAttribute("aria-pressed")).toBe("true");
  expect(answered.getAttribute("aria-disabled")).toBe("true");
});

// docs/code-standards.md §1: AudioButton, normal and slow, using useAudio.
test("an audio button plays at its speed, stops, and reports failure", async () => {
  let paused = true;
  const media = HTMLMediaElement.prototype;
  vi.spyOn(media, "paused", "get").mockImplementation(() => paused);
  const play = vi.spyOn(media, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    paused = false;
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  });
  vi.spyOn(media, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    paused = true;
    this.dispatchEvent(new Event("pause"));
  });
  render(
    <>
      <AudioButton slow src="a.mp3" label="学" />
      <AudioButton compact src="b.mp3" label="写" />
    </>,
  );
  await act(async () => {
    fireEvent.click(button(`${String(SLOW_RATE)}× Slow: 学`));
    await Promise.resolve();
  });
  const playing = button("Playing…: 学");
  expect(playing.getAttribute("aria-pressed")).toBe("true");
  expect((play.mock.contexts[0] as HTMLMediaElement).playbackRate).toBe(
    SLOW_RATE,
  );
  fireEvent.click(playing);
  expect(paused).toBe(true);
  play.mockRejectedValue(new DOMException("no", "NotSupportedError"));
  await act(async () => {
    fireEvent.click(button("Play 写"));
    await Promise.resolve();
  });
  expect(button("Play 写 (could not play)")).toBeTruthy();
});
