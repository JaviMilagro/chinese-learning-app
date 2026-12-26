// A character drawn from its pinyin: docs/test-me.md §3.2 and §5.6. The box is
// a stand-in that draws on command; HanziWriterBox.test.tsx draws with the real
// one.

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import type { WriterEvents } from "../../ui/useHanziWriter";
import { Question } from "./Question";
import { quizOfLevel } from "./quizFile";
import type { Answer } from "./quizRound";

const box = vi.hoisted(() => {
  // What the screen asked to be told of.
  const events: WriterEvents = {};
  return {
    events,
    restart: vi.fn(),
    reveal: vi.fn(),
    char: "",
    state: "ready",
  };
});
vi.mock("../../ui/useHanziWriter", () => ({
  useHanziWriter: (char: string, events: WriterEvents) => {
    box.char = char;
    box.events = events;
    return {
      target: () => undefined,
      state: box.state,
      restart: box.restart,
      reveal: box.reveal,
    };
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  box.state = "ready";
});

const answers = vi.fn();

function Asked({ item }: { item: Parameters<typeof Question>[0]["item"] }) {
  const [answer, setAnswer] = useState<Answer>();
  return (
    <Question
      item={item}
      stimulus={undefined}
      answer={answer}
      onAnswer={(given) => {
        answers(given);
        setAnswer(given);
      }}
      next="Next question"
      onNext={() => undefined}
    />
  );
}

async function ask() {
  const file = await quizOfLevel(3);
  const item = file?.items.find((i) => i.itemId === "hsk3-qq-char-safe");
  if (!item) throw new Error("no question");
  const { rerender } = render(<Asked item={item} />);
  // As the box does when something of it changes.
  return () => {
    rerender(<Asked item={item} />);
  };
}

const main = () => document.body.textContent;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const miss = (times: number) => {
  for (let i = 0; i < times; i++)
    act(() => {
      box.events.onMistake?.(0, false);
    });
};
const finish = () => {
  act(() => {
    box.events.onComplete?.();
  });
};
const sentence = () => document.querySelector("p[lang='zh-CN']");
const verdict = (text: string) =>
  screen.getByText(text, { selector: "section span" });

test("only the gap has pinyin, and the character stays hidden", async () => {
  await ask();
  expect(box.char).toBe("安");
  expect(
    [...document.querySelectorAll("rt")].map((rt) => rt.textContent),
  ).toEqual(["ān"]);
  expect(main()).not.toContain("安");
  expect(box.reveal).not.toHaveBeenCalled();
});

test("two wrong strokes are allowed", async () => {
  await ask();
  miss(2);
  expect(screen.getByRole("status")).toHaveTextContent("Wrong strokes: 2.");
  finish();
  expect(answers).toHaveBeenCalledWith("安");
  expect(verdict("Correct")).toBeInTheDocument();
  // The gap is filled, above the explanation, and the character shown.
  expect(sentence()).toHaveTextContent("安");
  expect(box.reveal).toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
});

test("a third wrong stroke makes it missed", async () => {
  await ask();
  miss(3);
  finish();
  expect(answers).toHaveBeenCalledWith("");
  expect(verdict("Not quite")).toBeInTheDocument();
});

test("Clear starts the character and the count again", async () => {
  await ask();
  miss(3);
  fireEvent.click(button("Clear"));
  expect(box.restart).toHaveBeenCalledOnce();
  expect(screen.getByRole("status")).toHaveTextContent("");
  miss(1);
  finish();
  expect(answers).toHaveBeenCalledWith("安");
});

test("not sure shows the character", async () => {
  await ask();
  fireEvent.click(button(/not sure/));
  expect(verdict("The answer")).toBeInTheDocument();
  expect(box.reveal).toHaveBeenCalled();
});

test("answered before the box is there, the character waits for it", async () => {
  box.state = "loading";
  const changed = await ask();
  fireEvent.click(button(/not sure/));
  expect(box.reveal).not.toHaveBeenCalled();
  box.state = "ready";
  changed();
  expect(box.reveal).toHaveBeenCalledOnce();
});

test.each(["loading", "failed"])(
  "with the box %s, Clear keeps its place but is not offered",
  async (state) => {
    box.state = state;
    const changed = await ask();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
    // There, so that nothing moves when it shows.
    expect(screen.getByText("Clear")).not.toBeVisible();
    box.state = "ready";
    changed();
    expect(button("Clear")).toBeInTheDocument();
  },
);
