// The Writing section of HSK 2 and 3 (docs/test-me.md §3.2): what each kind of
// item keeps as its answer, and what stands in for the box (§10).

import { act, fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { MockForm, MockStimulus } from "../../lib/content-types";
import { button } from "../../lib/test-media";
import { standInForDialog } from "../../ui/test-dialog";
import type { WriterEvents } from "../../ui/useHanziWriter";
import { paperOf } from "./paper";
import { begin, request, type Session } from "./session";
import { item, testForm } from "./testPaper";
import { showMock } from "./testScreen";

// The writing box draws nothing here: its events are fired by hand.
const box = vi.hoisted(() => {
  const events: Partial<WriterEvents> = {};
  return { events, state: "ready", restart: vi.fn(), reveal: vi.fn() };
});
vi.mock("../../ui/useHanziWriter", () => ({
  useHanziWriter: (_: string, events: WriterEvents) => {
    Object.assign(box, { events });
    return {
      target: () => undefined,
      state: box.state,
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
      prompt: {
        ...prompt,
        gapPinyin: "jiào",
        image: "part.webp",
        alt: "A part is missing.",
      },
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
    item("W2", 3, "write_char_pinyin", {
      prompt: { ...prompt, hanzi: "你____。", gapPinyin: "hǎo" },
      answer: {
        correctKey: null,
        correctOrder: null,
        targetChar: "好",
        strokeDataRef: "好",
      },
    }),
    item("W3", 4, "write_photo_sentence", {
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
const [PART, CHAR, NEXT, SENTENCE] = form.items.map((one) => one.itemId) as [
  string,
  string,
  string,
  string,
];

// jsdom lays nothing out: what grows is told by hand.
let grown = () => {};
const page = (name: "scrollHeight" | "clientHeight", height: number) =>
  vi.spyOn(document.documentElement, name, "get").mockReturnValue(height);

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        grown = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  box.state = "ready";
  standInForDialog();
});

function open(page: number, delivery: Session["delivery"] = "paper") {
  const initial: Session = {
    ...begin(paper, "id", delivery),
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
  expect(
    screen.getByRole("img", { name: "A part is missing." }),
  ).not.toBeNull();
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
    expect(screen.getByRole("navigation").textContent).toBe("1—2✓3—4—");
    fireEvent.click(button("Clear"));
    expect(held.current?.answers).toEqual({});
  },
);

test("More is said under the box only while the screen goes on below", () => {
  page("clientHeight", 568);
  const height = page("scrollHeight", 568);
  open(1);
  expect(screen.queryByText("More ↓")).toBeNull();
  height.mockReturnValue(700);
  act(() => {
    grown();
  });
  // For the eye only: a screen reader goes on by itself.
  expect(screen.getByText("More ↓").getAttribute("aria-hidden")).toBe("true");
  vi.stubGlobal("scrollY", 132);
  fireEvent.scroll(window);
  expect(screen.queryByText("More ↓")).toBeNull();
  vi.stubGlobal("scrollY", 0);
  fireEvent(window, new Event("resize"));
  expect(screen.getByText("More ↓")).not.toBeNull();
});

test("where the box cannot load, the character is picked instead", () => {
  box.state = "failed";
  const held = open(1);
  expect(screen.getByRole("alert").textContent).toBe(
    "The writing box could not load. Pick the character instead.",
  );
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "xue" } });
  fireEvent.click(button("学"));
  expect(held.current?.answers).toEqual({ [CHAR]: "学" });
  // The paper is still the one sat on paper.
  expect(held.current?.delivery).toBe("paper");
});

test.each(["学", "雪"])(
  "one picked as %s is not drawn any more, whatever the box does",
  (pick) => {
    box.state = "failed";
    const held = open(1);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "xue" },
    });
    fireEvent.click(button(pick));
    box.state = "ready";
    box.reveal.mockClear();
    fireEvent.click(button("Previous"));
    fireEvent.click(button("Next"));
    expect(button(pick).getAttribute("aria-pressed")).toBe("true");
    // The line is said only where it happened.
    expect(screen.queryByRole("alert")).toBeNull();
    expect(box.reveal).not.toHaveBeenCalled();
    // Nor once it is taken back.
    fireEvent.click(button(pick));
    expect(held.current?.answers).toEqual({});
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  },
);

test("the item after one that failed gets a box", () => {
  box.state = "failed";
  open(1);
  expect(screen.getByRole("alert")).not.toBeNull();
  box.state = "ready";
  fireEvent.click(button("Next"));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(button("Clear")).not.toBeNull();
});

test.each([true, false])(
  "a box that fails with the focus in it (%s) hands it on",
  (had) => {
    const held = open(1);
    const before = document.activeElement;
    const drawing = screen.getByRole("button", { name: "Clear" });
    if (had) drawing.focus();
    box.state = "failed";
    // Any change draws the screen again, as the strokes' failing does.
    act(() => {
      box.events.onMistake?.(0, false);
    });
    expect(document.activeElement).toBe(
      had ? screen.getByRole("alert") : before,
    );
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
  const held = open(3);
  expect(screen.getByRole("img", { name: "A child laughs." })).not.toBeNull();
  const field = screen.getByRole("textbox", {
    name: "Your sentence for question 4, using 高兴",
  });
  fireEvent.change(field, { target: { value: "我很高兴。" } });
  expect(held.current?.answers).toEqual({ [SENTENCE]: "我很高兴。" });
  const strip = () => screen.getByRole("navigation").textContent;
  // The strip says it is answered, and not what was typed.
  expect(strip()).toBe("1—2—3—4✓");
  fireEvent.change(field, { target: { value: "" } });
  expect(held.current?.answers).toEqual({});
  // Spaces alone stay in the box, and are no answer.
  fireEvent.change(field, { target: { value: "  　" } });
  expect(field).toHaveProperty("value", "  　");
  expect(strip()).toBe("1—2—3—4—");
  expect(button("Question 4, part 3").dataset.answered).toBe("false");
  click("Hand in Writing");
  expect(screen.getByText(/4 without an answer/)).not.toBeNull();
  const sent = request(paper, held.current as Session).answers;
  expect(sent.find((one) => one.itemId === SENTENCE)?.answer).toBeNull();
});

test("the box is for Chinese, names the word and takes no more than is sent", () => {
  const held = open(3);
  const field = screen.getByRole<HTMLTextAreaElement>("textbox");
  expect(field.getAttribute("lang")).toBe("zh-CN");
  expect(field.placeholder).toBe("请用「高兴」写一个句子……");
  expect(field.maxLength).toBe(500);
  // A keyboard that is composing is not held by `maxLength`.
  // The last is one character of two code units, which a cut by those halves.
  const long = `${"好".repeat(499)}𠮷好`;
  const kept = `${"好".repeat(499)}𠮷`;
  fireEvent.compositionStart(field);
  fireEvent.change(field, { target: { value: long } });
  expect(field.value).toBe(long);
  expect(held.current?.answers[SENTENCE]).toBe(kept);
  fireEvent.compositionEnd(field);
  expect(field.value).toBe(kept);
});

test("each character has its own count of wrong strokes", () => {
  const held = open(1);
  draw(3);
  click("Next");
  draw(0);
  expect(held.current?.answers).toEqual({ [CHAR]: "", [NEXT]: "好" });
});

test("Writing is named as such, with the gap's pinyin where no other is shown", () => {
  open(1);
  expect(screen.getByRole("banner").textContent).toContain("书写 第二部分");
  expect(screen.getByText("xué").tagName).toBe("RT");
});

const click = (name: string) => {
  fireEvent.click(button(name));
};

test("on a computer the character is typed and picked, each item on its own", () => {
  const held = open(1, "computer");
  const type = (value: string) => {
    fireEvent.change(screen.getByRole("textbox"), { target: { value } });
  };
  type("xue");
  click("学");
  expect(held.current?.answers).toEqual({ [CHAR]: "学" });
  click("Next");
  expect(screen.getByRole("textbox")).toHaveProperty("value", "");
});

const writing = (items: MockForm["items"]) => {
  const on = paperOf({ ...form, items });
  return showMock(on, {
    ...begin(on, "id", "paper"),
    stage: {
      at: "work",
      section: "writing",
      page: 0,
      deadline: Date.now() + 60_000,
    },
  });
};

test("a second sentence question has a box of its own", () => {
  const one = form.items[3] as MockForm["items"][number];
  writing([one, { ...one, itemId: `${one.itemId}-2`, itemNumber: 5 }]);
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "很好。" },
  });
  click("Next");
  expect(screen.getByRole("textbox")).toHaveProperty("value", "");
});

test.each([
  ["all", true],
  ["gap_only", false],
] as const)(
  "with showPinyin '%s' the words round the gap have pinyin: %s",
  (showPinyin, shown) => {
    writing([
      item("W2", 1, "write_char_pinyin", {
        showPinyin,
        prompt: {
          ...prompt,
          hanzi: "我____习。",
          tokensWithPinyin: [
            { hanzi: "我", pinyin: "wǒ" },
            { hanzi: "____", pinyin: null },
          ],
          gapPinyin: "xué",
        },
        answer: {
          correctKey: null,
          correctOrder: null,
          targetChar: "学",
          strokeDataRef: "学",
        },
      }),
    ]);
    expect(screen.queryByText("wǒ") !== null).toBe(shown);
    expect(screen.getByText("xué")).not.toBeNull();
  },
);
