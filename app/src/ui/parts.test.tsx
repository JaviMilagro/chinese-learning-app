// The components of docs/code-standards.md §1 that words and quizzes use.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { onClipUnavailableOffline, SLOW_RATE } from "../lib/audio";
import { rate } from "../lib/format";
import { fakeMedia } from "../lib/test-media";
import { answerTone, ratingTone, statusTone, type Tone } from "../lib/theme";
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
// The colours an element hands its stylesheet.
const toneOf = (element: HTMLElement) => ({
  background: element.style.getPropertyValue("--tone-background"),
  border: element.style.getPropertyValue("--tone-border"),
  text: element.style.getPropertyValue("--tone-text"),
  // Absent from a tone that fills no bar, as `toEqual` reads undefined.
  bar: element.style.getPropertyValue("--tone-bar") || undefined,
});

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

// docs/code-standards.md §1, LevelPicker.
test("a level picker lists the levels with content, then one line", () => {
  const { open, row } = picker();
  open();
  const lines = screen.getAllByRole("listitem");
  expect(lines.map((line) => line.textContent)).toEqual([
    "HSK 1 ✓",
    "HSK 2",
    "HSK 3 · Locked",
    "HSK 4 and above · Coming later",
  ]);
  // The last one is words, not a control.
  expect(lines.at(-1)?.querySelector("button")).toBeNull();
  expect(row(/^HSK 1/).getAttribute("aria-current")).toBe("true");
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
  // The current level again only closes.
  open();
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

// docs/code-standards.md §5: what is listened to is released.
test("the level list listens only while it is open", () => {
  const added = vi.spyOn(document, "addEventListener");
  const removed = vi.spyOn(document, "removeEventListener");
  const { open, opener } = picker();
  open();
  fireEvent.click(opener);
  const ours = (spy: typeof added) =>
    spy.mock.calls
      .filter(([type]) => type === "click" || type === "keydown")
      .map(([type, listener]) => [type, listener]);
  expect(ours(added)).toHaveLength(2);
  expect(ours(removed)).toEqual(ours(added));
});

test("Escape is the list's alone, and a tap on a control keeps the focus", () => {
  const around = vi.fn();
  const { open, row, isOpen } = picker();
  // Between the picker and the page, as a sheet is.
  document.body.addEventListener("keydown", around);
  open();
  // A sheet around the picker stays open.
  fireEvent.keyDown(row(/^HSK 2/), { key: "Escape" });
  expect(around).not.toHaveBeenCalled();
  document.body.removeEventListener("keydown", around);
  // The focus is elsewhere while the list is open, and nothing has blurred.
  act(() => {
    button("Elsewhere").focus();
  });
  open();
  fireEvent.click(button("Elsewhere"));
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(button("Elsewhere"));
});

// docs/contracts/app.md, Levels: labels come from lib/levels.
test("a level badge says its level", () => {
  render(<LevelBadge level={7} />);
  screen.getByText("HSK 7–9");
});

test("a level above the learner's is in its own colour", () => {
  render(
    <>
      <LevelBadge level={1} />
      <LevelBadge level={4} above />
    </>,
  );
  expect(screen.getByText("HSK 1").getAttribute("style")).toBeNull();
  expect(screen.getByText("HSK 4").style.getPropertyValue("--tone-text")).toBe(
    "#8A4C08",
  );
});

// docs/vocabulary.md, Status enum & shared tones: a word and its colour.
test.each([
  ["new", "New"],
  ["learning", "Learning"],
  ["due", "Due"],
  ["mistake", "Mistake"],
  ["mastered", "Mastered"],
] as const)("the status %s reads %s in its tone", (status, word) => {
  render(<StatusTag status={status} />);
  expect(toneOf(screen.getByText(word))).toEqual(statusTone[status]);
});

// docs/vocabulary.md, Due-date wording and rating tones.
test.each([
  ["again", 0, "Today"],
  ["hard", 1, "Tomorrow"],
  ["good", 6, "In 6 days"],
  ["easy", 15, "In 15 days"],
] as const)("after %s the pill says when it returns", (rating, days, words) => {
  const { container } = render(<RatingPill rating={rating} days={days} />);
  const pill = screen.getByText(words, { exact: false });
  expect(toneOf(pill)).toEqual(ratingTone[rating]);
  // docs/code-standards.md §4 rule 12: the rating is not colour alone.
  expect(container.textContent.toLowerCase()).toBe(
    `${rating}: ${words.toLowerCase()}`,
  );
});

test("the rating bar shows the four answers in order, with their days", () => {
  const rated = vi.fn();
  render(
    <RatingBar
      days={{ again: 1, hard: 2, good: 6, easy: 15 }}
      onRate={rated}
    />,
  );
  screen.getByRole("group", { name: "Rate your answer" });
  const answers = screen.getAllByRole("button");
  expect(answers.map((answer) => answer.textContent)).toEqual([
    "Again Tomorrow",
    "Hard In 2 days",
    "Good In 6 days",
    "Easy In 15 days",
  ]);
  expect(answers.map(toneOf)).toEqual(
    (["again", "hard", "good", "easy"] as const).map(
      (r): Tone => ratingTone[r],
    ),
  );
  for (const answer of answers) fireEvent.click(answer);
  expect(rated.mock.calls).toEqual([["again"], ["hard"], ["good"], ["easy"]]);
});

test("one gesture rates one card, also when the bar stays", () => {
  const rated = vi.fn();
  render(
    <RatingBar
      days={{ again: 1, hard: 2, good: 6, easy: 15 }}
      onRate={rated}
    />,
  );
  const good = button("Good In 6 days");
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
      <WordRow
        word="学"
        pinyin="xué"
        meanings={["to study", "to learn"]}
        onOpen={opened}
      />
      <WordRow
        word="写"
        pinyin="xiě"
        meanings={["to write"]}
        badge={<LevelBadge level={4} />}
        trailing={<StatusTag status="new" />}
      />
    </>,
  );
  fireEvent.click(button("学 xué to study; to learn"));
  expect(opened).toHaveBeenCalledOnce();
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.getByText("写").getAttribute("lang")).toBe("zh-CN");
  screen.getByText("HSK 4");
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

// docs/code-standards.md §1 and §4 rule 12: a sign, a word and a colour.
test.each([
  ["correct", "✓ Correct"],
  ["wrong", "✗ Wrong"],
] as const)("an answer marked %s says %s in its tone", (mark, words) => {
  render(
    <QuizOption
      letter="A"
      text="学"
      chinese
      pinyin="xué"
      meta="to study"
      chosen
      mark={mark}
    />,
  );
  const answer = button(/学/);
  expect(toneOf(answer)).toEqual(answerTone[mark]);
  expect(answer.textContent).toContain(words);
  expect(answer.textContent).toContain("xué");
  expect(answer.textContent).toContain("to study");
  expect(screen.getByText("学").getAttribute("lang")).toBe("zh-CN");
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

test.each([
  [false, "Not right. The answer is A, 学."],
  [true, "The answer is A, 学."],
])("with no answer given: %s, the right one is said", (skipped, words) => {
  render(
    <QuizOption
      letter="A"
      text="学"
      chinese
      chosen={false}
      skipped={skipped}
      mark="correct"
    />,
  );
  const said = screen.getByRole("status");
  expect(said.textContent).toBe(words);
  // Read with a Chinese voice, as on the button.
  expect(said.querySelector("[lang='zh-CN']")?.textContent).toBe("学");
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
  expect(button("Play at 0.75× 学")).toHaveTextContent(rate(SLOW_RATE));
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
    fireEvent.click(button(`${rate(SLOW_RATE)} Slow: 学`));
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

// lib/audio: a refused start is a failure, a cancelled one is not.
test.each([
  ["NotAllowedError", "Play 学 (could not play)"],
  ["NotSupportedError", "Play 学 (could not play)"],
  ["AbortError", "Play 学"],
])("after %s the button is named %s", async (error, name) => {
  const media = HTMLMediaElement.prototype;
  const play = vi
    .spyOn(media, "play")
    .mockRejectedValue(new DOMException("no", error));
  vi.spyOn(media, "pause").mockImplementation(() => undefined);
  const { container } = render(<AudioButton compact src="a.mp3" label="学" />);
  const icon = () => container.querySelector("path")?.getAttribute("d");
  const speaker = icon();
  const tap = () =>
    act(async () => {
      fireEvent.click(screen.getByRole("button"));
      await Promise.resolve();
    });
  await tap();
  expect(screen.getByRole("button")).toHaveAccessibleName(name);
  // The icon says it too.
  expect(icon() === speaker).toBe(name === "Play 学");
  // Another try starts clean.
  play.mockResolvedValue(undefined);
  await tap();
  expect(screen.getByRole("button")).toHaveAccessibleName("Play 学");
});

test("an audio button is compact or small, not both", () => {
  // @ts-expect-error A compact button has one size.
  render(<AudioButton compact small src="a.mp3" label="学" />);
  expect(screen.getByRole("button")).toBeDefined();
});

test("an arrow with no class of its own writes none", () => {
  const { container } = render(
    <LevelPicker
      highestUnlockedLevel={2}
      value={1}
      onChange={vi.fn()}
      onLocked={vi.fn()}
    />,
  );
  const arrow = container.querySelector("svg");
  expect(arrow?.getAttribute("class")).not.toMatch(/undefined/);
});

// docs/contracts/app.md, Recorded audio: a clip can break after it has begun.
test.each([
  ["heard", true, true],
  ["heard with a connection", true, false],
  ["stopped", false, true],
  ["replaced", false, true],
])("a file that breaks once %s", async (how, marked, offline) => {
  const media = fakeMedia();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(!offline);
  const told = vi.fn();
  const forget = onClipUnavailableOffline(told);
  render(
    <>
      <AudioButton compact src="a.mp3" label="学" />
      <AudioButton compact src="b.mp3" label="写" />
    </>,
  );
  const tap = (name: string) =>
    act(async () => {
      fireEvent.click(button(name));
      await Promise.resolve();
    });
  await tap("Play 学");
  if (how === "stopped") await tap("Play 学");
  if (how === "replaced") await tap("Play 写");
  media.fail();
  forget();
  expect(button(/学/)).toHaveAccessibleName(
    marked ? "Play 学 (could not play)" : "Play 学",
  );
  // What broke after another took its place is that other one.
  const theirs = how === "replaced";
  expect(button(/写/)).toHaveAccessibleName(
    theirs ? "Play 写 (could not play)" : "Play 写",
  );
  expect(told).toHaveBeenCalledTimes((marked || theirs) && offline ? 1 : 0);
  // Another try starts clean.
  if (marked) {
    await tap("Play 学 (could not play)");
    expect(button("Play 学")).toBeTruthy();
  }
});
