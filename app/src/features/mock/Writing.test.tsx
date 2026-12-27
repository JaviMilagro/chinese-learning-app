// The Writing section of HSK 2 and 3 (docs/test-me.md §3.2): what each kind of
// item keeps as its answer.

import { act, fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { MockForm, MockStimulus } from "../../lib/content-types";
import { button } from "../../lib/test-media";
import { standInForDialog } from "../../ui/test-dialog";
import type { WriterEvents } from "../../ui/useHanziWriter";
import { paperOf } from "./paper";
import { begin, type Session } from "./session";
import { item, testForm } from "./testPaper";
import { showMock } from "./testScreen";

// The writing box draws nothing here: its events are fired by hand.
const box = vi.hoisted(() => {
  const events: Partial<WriterEvents> = {};
  return { events, restart: vi.fn(), reveal: vi.fn() };
});
vi.mock("../../ui/useHanziWriter", () => ({
  useHanziWriter: (_: string, events: WriterEvents) => {
    Object.assign(box, { events });
    return {
      target: () => undefined,
      state: "ready",
      restart: box.restart,
      reveal: box.reveal,
    };
  },
}));

const prompt = {
  hanzi: null,
  tokensWithPinyin: null,
  gapPinyin: null,
  givenWord: null,
  image: null,
  minChars: null,
};
const parts: MockStimulus = {
  ...(testForm.stimuli[2] as MockStimulus),
  stimulusId: "parts",
  bank: [{ letter: "A", word: "口", isSpare: false }],
};
const form: MockForm = {
  ...testForm,
  stimuli: [parts],
  items: [
    item("W1", 1, "write_component", {
      stimulusId: "parts",
      prompt: { ...prompt, gapPinyin: "jiào", image: "part.webp" },
    }),
    item("W2", 2, "write_char_pinyin", {
      prompt: { ...prompt, hanzi: "我____习。", gapPinyin: "xué" },
      answer: {
        correctKey: null,
        correctOrder: null,
        targetChar: "学",
        strokeDataRef: "学",
      },
    }),
    item("W3", 3, "write_photo_sentence", {
      prompt: {
        ...prompt,
        givenWord: "高兴",
        image: "photo.webp",
        alt: "A child laughs.",
      },
    }),
  ],
};
const paper = paperOf(form);
const [PART, CHAR, SENTENCE] = form.items.map((one) => one.itemId) as [
  string,
  string,
  string,
];

beforeEach(() => {
  standInForDialog();
});

function open(page: number) {
  const initial: Session = {
    ...begin(paper, "id", "paper"),
    stage: {
      at: "work",
      section: "writing",
      page,
      deadline: Date.now() + 60_000,
    },
  };
  return showMock(paper, initial);
}
const draw = (wrong: number) => {
  act(() => {
    for (let n = 0; n < wrong; n += 1) box.events.onMistake?.(0, false);
  });
  act(() => {
    box.events.onComplete?.();
  });
};

test("the missing part is picked by its letter, under how it is said", () => {
  const held = open(0);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "第 1 题 · 选部件，补汉字",
  );
  expect(screen.getByText("jiào")).not.toBeNull();
  fireEvent.click(button(/^A /));
  expect(held.current?.answers).toEqual({ [PART]: "A" });
});

test.each([
  [2, "学"],
  [3, ""],
])(
  "drawn with %i wrong strokes it is kept as '%s', until cleared",
  (wrong, kept) => {
    const held = open(1);
    draw(wrong);
    expect(held.current?.answers).toEqual({ [CHAR]: kept });
    expect(screen.queryByText(/Wrong strokes|Correct/)).toBeNull();
    // The strip says it is answered, and not what was drawn.
    expect(screen.getByRole("navigation").textContent).toBe("1—2✓3—");
    fireEvent.click(button("Clear"));
    expect(held.current?.answers).toEqual({});
  },
);

test("a character drawn before stands there when its page comes back", () => {
  open(1);
  draw(0);
  fireEvent.click(button("Previous"));
  box.reveal.mockClear();
  fireEvent.click(button("Next"));
  expect(box.reveal).toHaveBeenCalled();
});

test("a sentence is kept as typed, and an emptied one is blank", () => {
  const held = open(2);
  expect(screen.getByRole("img", { name: "A child laughs." })).not.toBeNull();
  const field = screen.getByRole("textbox", {
    name: "Your sentence for question 3",
  });
  fireEvent.change(field, { target: { value: "我很高兴。" } });
  expect(held.current?.answers).toEqual({ [SENTENCE]: "我很高兴。" });
  fireEvent.change(field, { target: { value: "" } });
  expect(held.current?.answers).toEqual({});
  click("Hand in Writing");
  expect(screen.getByText(/3 without an answer/)).not.toBeNull();
});

const click = (name: string) => {
  fireEvent.click(button(name));
};
