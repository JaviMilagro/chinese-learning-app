// The components of docs/code-standards.md §1 that words and quizzes use.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { SLOW_RATE } from "../lib/audio";
import { lockHint } from "../lib/format";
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

// docs/contracts/app.md, Levels, and docs/code-standards.md §1: LevelPicker.
const picker = () => {
  const changed = vi.fn();
  const locked = vi.fn();
  render(
    <>
      <LevelPicker
        highestUnlockedLevel={2}
        value={1}
        onChange={changed}
        onLocked={locked}
      />
      <button type="button">Elsewhere</button>
    </>,
  );
  const opener = button("HSK level: HSK 1");
  const open = () => {
    fireEvent.click(opener);
  };
  const row = (name: RegExp) => button(name);
  const isOpen = () => opener.getAttribute("aria-expanded") === "true";
  return { changed, locked, opener, open, row, isOpen };
};

test("a level picker lists all seven levels and marks the current one", () => {
  const { open, row } = picker();
  open();
  expect(screen.getAllByRole("listitem")).toHaveLength(7);
  expect(row(/^HSK 1/).getAttribute("aria-current")).toBe("true");
  expect(row(/^HSK 3/).textContent).toContain(lockHint(3, 2));
  expect(row(/^HSK 4/).textContent).toContain("Coming later");
});

test("only a selectable level is picked, and a locked one is reported", () => {
  const { changed, locked, opener, open, row, isOpen } = picker();
  open();
  fireEvent.click(row(/^HSK 2/));
  expect(changed.mock.calls).toEqual([[2]]);
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(opener);
  open();
  fireEvent.click(row(/^HSK 3/));
  expect(locked.mock.calls).toEqual([[3]]);
  expect(isOpen()).toBe(false);
  open();
  expect(row(/^HSK 4/).getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(row(/^HSK 4/));
  expect(isOpen()).toBe(true);
  expect(changed).toHaveBeenCalledOnce();
  expect(locked).toHaveBeenCalledOnce();
  // The current level again only closes.
  fireEvent.click(row(/^HSK 1/));
  expect(changed).toHaveBeenCalledOnce();
});

test("Escape, a tap outside and tabbing away close the level list", () => {
  const { opener, open, row, isOpen } = picker();
  open();
  row(/^HSK 2/).focus();
  fireEvent.keyDown(document, { key: "a" });
  expect(isOpen()).toBe(true);
  fireEvent.keyDown(row(/^HSK 2/), { key: "Escape" });
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(opener);
  open();
  opener.blur();
  fireEvent.click(document.body);
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(opener);
  open();
  act(() => {
    button("Elsewhere").focus();
  });
  expect(isOpen()).toBe(false);
});

// docs/contracts/app.md, Levels: labels come from lib/levels.
test("badges and tags say in words what their colour says", () => {
  render(
    <>
      <LevelBadge level={7} />
      <StatusTag status="due" />
      <RatingPill rating="easy" days={15} />
      <RatingPill rating="again" days={1} />
    </>,
  );
  // docs/vocabulary.md: the pill says when the word returns.
  for (const text of ["HSK 7–9", "Due", "In 15 days", "Tomorrow"])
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

test("one gesture rates one card, also when the bar stays", () => {
  const rated = vi.fn();
  render(
    <RatingBar
      days={{ again: 1, hard: 2, good: 6, easy: 15 }}
      onRate={rated}
    />,
  );
  const good = button("Good in 6 days");
  // A held key: the repeats are refused before they become clicks.
  expect(fireEvent.keyDown(good, { key: "Enter" })).toBe(true);
  expect(fireEvent.keyDown(good, { key: "Enter", repeat: true })).toBe(false);
  // The second click of a double tap.
  fireEvent.click(good, { detail: 1 });
  fireEvent.click(good, { detail: 2 });
  expect(rated).toHaveBeenCalledOnce();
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

// docs/contracts/app.md, Shared UI: the result is heard once.
test("a marked question is announced by its right answer", () => {
  const options = (picked?: string) => (
    <>
      {[
        ["A", "学"],
        ["B", "写"],
      ].map(([letter = "", text = ""]) => (
        <QuizOption
          key={letter}
          letter={letter}
          text={text}
          chosen={picked === letter}
          mark={
            picked && (letter === "A" || letter === picked)
              ? letter === "A"
                ? "correct"
                : "wrong"
              : undefined
          }
        />
      ))}
    </>
  );
  const heard = () =>
    screen.getAllByRole("status").map((region) => region.textContent);
  const { rerender } = render(options());
  // The regions are there before anything is put in them.
  expect(heard()).toEqual(["", ""]);
  rerender(options("A"));
  expect(heard()).toEqual(["Correct", ""]);
  rerender(options("B"));
  expect(heard()).toEqual(["Not right. The answer is A, 学.", ""]);
});

test("another clip in the same button starts clean and stops the old", async () => {
  let paused = true;
  const media = HTMLMediaElement.prototype;
  vi.spyOn(media, "paused", "get").mockImplementation(() => paused);
  const play = vi
    .spyOn(media, "play")
    .mockRejectedValueOnce(new DOMException("no", "NotSupportedError"))
    .mockImplementation(function (this: HTMLMediaElement) {
      paused = false;
      this.dispatchEvent(new Event("play"));
      return Promise.resolve();
    });
  const pause = vi.spyOn(media, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    paused = true;
    this.dispatchEvent(new Event("pause"));
  });
  const tap = () =>
    act(async () => {
      fireEvent.click(screen.getByRole("button"));
      await Promise.resolve();
    });
  const { rerender } = render(<AudioButton src="gone.mp3" label="一" />);
  await tap();
  expect(button("Listen: 一 (could not play)")).toBeTruthy();
  rerender(<AudioButton src="two.mp3" label="二" />);
  expect(button("Listen: 二")).toBeTruthy();
  await tap();
  expect(play).toHaveBeenCalledTimes(2);
  pause.mockClear();
  rerender(<AudioButton src="three.mp3" label="三" />);
  expect(pause).toHaveBeenCalled();
  expect(button("Listen: 三")).toBeTruthy();
});

test("the small slow button says its speed", () => {
  render(<AudioButton slow compact src="a.mp3" label="学" />);
  expect(button("Play slowly 学")).toHaveTextContent(`${String(SLOW_RATE)}×`);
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
