// A retest of what was missed in a mock (docs/test-me.md §5.4), with a made-up
// paper.

import {
  cleanup,
  fireEvent,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { addToRetest } from "../../data/functions";
import type {
  ExamAudio,
  MockForm,
  MockStimulus,
  TestItem,
} from "../../lib/content-types";
import * as audioLib from "../../lib/audio";
import * as media from "../../lib/media";
import { quizAddress, retestAddress } from "./addresses";
import { useWithMocks } from "./mockQuestions";
import { button, click, open, shell } from "./testing";

const neverShown = vi.hoisted(() => vi.fn());
vi.mock("../../lib/update", async (original) => ({
  ...(await original()),
  useNeverShown: neverShown,
}));

const PICTURE = "hsk1-full-1/L1/1";
const DIALOGUE = "hsk1-full-1/L3/1";
const REPLY = "hsk1-full-1/R3/1";
const BANK = "hsk1-full-1/R2/1";
const MATCH = "hsk1-full-1/R1/1";
const PART = "hsk1-full-1/W1/1";
const HEARD = "hsk1-full-1/L2/1";
const TEXT = "hsk1-full-1/R4/1";
const SENTENCE = "hsk1-full-1/W2/1";
// Of the quiz's own file.
const QUIZ_GAP = "hsk1-qq-measure-book";

const recording = (name: string, script: string): ExamAudio => ({
  path: `mock/${name}.mp4`,
  script,
  introScript: null,
  playCount: 2,
  pauseBetweenPlaysSec: 6,
  durationSec: 2,
  voices: [],
});

function item(
  itemId: string,
  type: TestItem["type"],
  more: Partial<TestItem> & { said?: string } = {},
): TestItem {
  const { said, ...rest } = more;
  const part = itemId.split("/")[1] ?? "";
  // What every question here has, then what names this one.
  const same = {
    grammarId: null,
    showPinyin: "all" as const,
    options: [],
    answer: {
      correctKey: "A" as const,
      correctOrder: null,
      targetChar: null,
      strokeDataRef: null,
    },
    review: {
      destination: "retest" as const,
      transcriptPinyin: said ?? null,
      oneLineExplanation: "Because.",
      vocabWordId: null,
      targetChar: null,
      grammarId: null,
    },
    prompt: {
      image: null,
      hanzi: null,
      tokensWithPinyin: null,
      gapPinyin: null,
      givenWord: null,
      minChars: null,
    },
  };
  const sections = { L: "listening", R: "reading", W: "writing" } as const;
  return {
    ...same,
    itemId,
    part,
    type,
    stimulusId: `${itemId}/s`,
    section: sections[part[0] as keyof typeof sections],
    mode: "mock",
    level: 1,
    itemNumber: 1,
    ...rest,
  };
}
const stimulus = (
  itemId: string,
  more: Partial<MockStimulus>,
): MockStimulus => ({
  stimulusId: `${itemId}/s`,
  level: 1,
  section: "reading",
  part: "R1",
  kind: "bank_words",
  audio: null,
  passage: null,
  bank: null,
  mediaAssets: [],
  ...more,
});
const picture = (key: "A" | "B", alt: string) => ({
  key,
  word: null,
  pinyin: null,
  meaning: null,
  image: `mock/${key}.webp`,
  alt,
});

const form: MockForm = {
  formId: "hsk1-full-1",
  level: 1,
  length: "full",
  stimuli: [
    stimulus(PART, { bank: [{ letter: "A", isSpare: false, word: "女" }] }),
    stimulus(TEXT, {
      passage: { hanzi: "他是我朋友。", tokensWithPinyin: null },
    }),
    stimulus(PICTURE, { audio: recording("cat", "猫。") }),
    stimulus(DIALOGUE, { audio: recording("talk", "你好。") }),
    stimulus(REPLY, {
      bank: [
        {
          letter: "A",
          isSpare: false,
          tokensWithPinyin: [
            { hanzi: "不客气", pinyin: "bú kèqi" },
            { hanzi: "。", pinyin: null },
          ],
        },
      ],
    }),
    stimulus(BANK, { bank: [{ letter: "A", isSpare: false, word: "请" }] }),
    stimulus(MATCH, {
      bank: [
        { letter: "E", isSpare: false, image: "mock/e.webp", alt: "A pen." },
        { letter: "F", isSpare: false, image: "mock/f.webp", alt: "A book." },
      ],
    }),
  ],
  items: [
    // One recording, its own: no shared one before it.
    item(HEARD, "listen_pic_match", {
      stimulusId: null,
      audio: recording("alone", "好。"),
      options: [{ ...picture("A", ""), alt: undefined }],
    }),
    item(TEXT, "read_star_mcq", {
      options: [
        { key: "A", word: "朋友", pinyin: "péngyou", meaning: "friend" },
      ],
    }),
    item(PICTURE, "listen_pic_choice", {
      options: [picture("A", "A cat."), picture("B", "A dog.")],
    }),
    item(DIALOGUE, "listen_text_choice", {
      audio: recording("asked", "问：他说什么？"),
      said: "Nǐ hǎo. Wèn: Tā shuō shénme?",
      options: [{ key: "A", word: "你好", pinyin: "nǐ hǎo", meaning: "hello" }],
    }),
    item(REPLY, "read_reply_match"),
    item(BANK, "read_word_bank"),
    item(MATCH, "read_pic_match", {
      answer: {
        correctKey: "F" as "A",
        correctOrder: null,
        targetChar: null,
        strokeDataRef: null,
      },
    }),
    item(SENTENCE, "write_photo_sentence"),
    item(PART, "write_component", {
      review: {
        ...item(PART, "write_component").review,
        destination: "writing",
      },
    }),
  ],
};

// Of a second paper, to fail on its own.
const OTHER = "hsk1-full-2/L1/1";
const QUIZ_ORDER = "hsk1-qq-order-mother";

// The app's papers: these, and none of any other name. Those in `offline` cannot
// be read, and `held` keeps every answer back until it is let go.
const offline = vi.hoisted(() => new Set<string>());
const held = vi.hoisted(() => ({ wait: Promise.resolve() }));
const reads = vi.hoisted(() => [] as string[]);
vi.mock("../../lib/mocks", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadForm: async (formId: string) => {
    reads.push(formId);
    await held.wait;
    if (offline.has(formId)) throw new Error("offline");
    if (formId === form.formId) return form;
    if (formId !== "hsk1-full-2") return undefined;
    const options = [picture("A", "A fish.")];
    const items = [item(OTHER, "listen_pic_choice", { options })];
    return { ...form, formId, items, stimuli: [] };
  },
}));

afterEach(() => {
  offline.clear();
  reads.length = 0;
  held.wait = Promise.resolve();
});

const retests = () => [...shell.server.retests(shell.me).keys()];
const retest = async (id: string) => {
  await open(1, retestAddress(1, [id]));
  await screen.findByRole("group", { name: "Answer choices" });
};
const choose = (name: RegExp) => {
  fireEvent.click(
    within(screen.getByRole("group", { name: "Answer choices" })).getByRole(
      "button",
      { name },
    ),
  );
};
// A reload by which every paper reads.
const reloadWithAllPapers = async () => {
  const path = `${location.pathname}${location.search}`;
  const state: unknown = history.state;
  cleanup();
  offline.clear();
  await open(1, path, state);
};
// The hub's card.
const follow = async () => {
  fireEvent.click(await screen.findByRole("link", { name: /Retest missed/ }));
};
const listed = async (ids: string[]) => {
  await open(1);
  await addToRetest(ids);
};

test("the hub counts the misses of mocks whose paper the app has", async () => {
  await listed([PICTURE, REPLY, "hsk1-full-9/L1/1", PART]);
  await screen.findByText("2 missed HSK 1 questions");
});

test("pictures are the answers, and a right one leaves the list", async () => {
  await listed([PICTURE]);
  await follow();
  await screen.findByText("Listen, then pick the picture");
  expect(screen.getByRole("img", { name: "A dog." }).getAttribute("src")).toBe(
    "/images/mock/B.webp",
  );
  expect(screen.getByText("HSK 1 · Listening")).toBeTruthy();
  choose(/A cat\./);
  await screen.findByText("Because.");
  await vi.waitFor(() => {
    expect(retests()).toEqual([]);
  });
});

test("both recordings of a dialogue play, and are spelt after the answer", async () => {
  const fetched = vi.spyOn(audioLib, "prefetchClips");
  await retest(DIALOGUE);
  for (const name of ["the recording", "the question"]) {
    expect(await button(`Listen: ${name}`)).toBeTruthy();
    expect(await button(`0.75× Slow: ${name}`)).toBeTruthy();
  }
  await vi.waitFor(() => {
    expect(fetched.mock.calls.at(-1)?.[0]).toEqual([
      "mock/talk.mp4",
      "mock/asked.mp4",
    ]);
  });
  expect(document.body.textContent).not.toContain("Wèn:");
  choose(/你好/);
  await screen.findByText("Because.");
  const lines = [...document.querySelectorAll("p")].map((p) => p.textContent);
  const from = lines.indexOf("你好。");
  expect(lines.slice(from, from + 4)).toEqual([
    "你好。",
    "Nǐ hǎo.",
    "问：他说什么？",
    "Wèn: Tā shuō shénme?",
  ]);
});

test("a single recording of the question's own plays once", async () => {
  await retest(HEARD);
  await screen.findByText("Listen, then pick the picture");
  // A picture the paper does not describe is still named.
  expect(screen.getByRole("img", { name: "Picture" })).toBeTruthy();
  expect(await button("Listen: the recording")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Listen: the question" }),
  ).toBeNull();
});

test("a question on a text shows it, under Reading", async () => {
  await retest(TEXT);
  await screen.findByText("HSK 1 · Reading & Vocab");
  await screen.findByText("他是我朋友。");
});

test("a bank's sentence shows its pinyin", async () => {
  await retest(REPLY);
  await screen.findByText("bú kèqi");
});

test("a quiz's results offer the retest of a mock's miss", async () => {
  await listed([PICTURE]);
  cleanup();
  await open(1, quizAddress(1, [QUIZ_GAP]));
  await screen.findByRole("group", { name: "Answer choices" });
  choose(/本/);
  await click("See results");
  expect(await button("Retest missed")).toBeTruthy();
});

test("papers that cannot be read are not counted, and a retest says so", async () => {
  offline.add(form.formId);
  await listed([PICTURE]);
  await screen.findByRole("button", { name: /Start/ });
  expect(screen.queryByRole("link", { name: /Retest missed/ })).toBeNull();
  cleanup();
  neverShown.mockClear();
  await open(1, retestAddress(1, [PICTURE]));
  await screen.findByText("The questions could not be loaded.");
  // So that a paper missed as a new version took over is loaded again.
  expect(neverShown).toHaveBeenLastCalledWith(true);
});

test.each([
  ["a reply", REPLY, "Pick the reply", /不客气。/],
  ["a word", BANK, "Pick the word that fits", /请/],
  ["a picture", MATCH, "Pick the picture that fits", /A book\./],
])("%s of a shared bank is picked", async (_, id, instruction, answer) => {
  await retest(id);
  await screen.findByText(instruction);
  choose(answer);
  await screen.findByText("Because.");
  expect(
    screen.getByRole("button", { name: answer }).getAttribute("data-mark"),
  ).toBe("correct");
});

test("a miss again is named by its picture, and stays listed", async () => {
  await listed([PICTURE]);
  await follow();
  await screen.findByRole("group", { name: "Answer choices" });
  choose(/A dog\./);
  await click("See results");
  await screen.findByRole("heading", { name: "Retest results" });
  expect(screen.getByRole("img", { name: "A cat." })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Added to Retest: A cat." }),
  ).toBeTruthy();
  expect(await button("Retest missed")).toBeTruthy();
  expect(retests()).toEqual([PICTURE]);
});

test("what a picture of a bank shows is not said as Chinese", async () => {
  await retest(MATCH);
  choose(/A pen\./);
  await screen.findByText("Because.");
  const said = screen
    .getAllByRole("status")
    .find((one) => one.textContent.includes("The answer is"));
  expect(said?.textContent).toBe("Not right. The answer is F, A book..");
  expect(said?.querySelector("[lang]")).toBeNull();
});

test("an ordinary quiz reads no paper", async () => {
  await open(1, quizAddress(1, [QUIZ_GAP]));
  await screen.findByRole("group", { name: "Answer choices" });
  choose(/本/);
  await click("See results");
  await screen.findByRole("heading", { name: "Quiz results" });
  expect(reads).toEqual([]);
});

test("a paper is read once for all its questions, and pictures come ahead", async () => {
  const fetched = vi.spyOn(media, "prefetchImages");
  await open(1, retestAddress(1, [PICTURE, DIALOGUE]));
  await screen.findByRole("group", { name: "Answer choices" });
  expect(reads).toEqual([form.formId]);
  // Asked for by an effect, which may run after the screen is first seen.
  await vi.waitFor(() => {
    expect(fetched.mock.calls.at(-1)?.[0].filter(Boolean)).toEqual([
      "mock/A.webp",
      "mock/B.webp",
    ]);
  });
});

test("nothing is counted until the papers are read", async () => {
  let go = () => {};
  held.wait = new Promise((resolve) => {
    go = resolve;
  });
  await listed([QUIZ_ORDER, PICTURE]);
  await screen.findByRole("button", { name: /Start/ });
  await vi.waitFor(() => {
    expect(retests()).toHaveLength(2);
  });
  expect(screen.queryByRole("link", { name: /Retest missed/ })).toBeNull();
  go();
  await screen.findByText("2 missed HSK 1 questions");
});

test("a paper that cannot be read takes away only its own misses", async () => {
  offline.add("hsk1-full-2");
  await listed([QUIZ_ORDER, PICTURE, OTHER]);
  await screen.findByText("2 missed HSK 1 questions");
  cleanup();
  await open(1, retestAddress(1, [PICTURE, OTHER]));
  await screen.findByRole("img", { name: "A cat." });
  expect(screen.getByText("1 / 1")).toBeTruthy();
});

test("the quiz's results offer what can be read", async () => {
  offline.add("hsk1-full-2");
  await listed([QUIZ_ORDER, OTHER]);
  cleanup();
  await open(1, quizAddress(1, [QUIZ_GAP]));
  await screen.findByRole("group", { name: "Answer choices" });
  choose(/本/);
  await click("See results");
  await click("Retest missed");
  await screen.findByRole("group", { name: "Words" });
  expect(screen.getByText("1 / 1")).toBeTruthy();
});

test("after a reload a paper that now reads brings its question unanswered", async () => {
  offline.add("hsk1-full-2");
  await retest([OTHER, PICTURE, DIALOGUE].join(","));
  choose(/A cat\./);
  await click("Next question");
  await button("Listen: the question");
  await reloadWithAllPapers();
  // Not the one gone past, and nothing is answered for it.
  await screen.findByRole("img", { name: "A fish." });
  expect(screen.getByText("2 / 3")).toBeTruthy();
  expect(screen.queryByText("Because.")).toBeNull();
  choose(/A fish\./);
  await click("Next question");
  expect(await button("Listen: the question")).toBeTruthy();
});

test("answers stay with their questions through a reload, to the results", async () => {
  offline.add("hsk1-full-2");
  await retest([OTHER, PICTURE].join(","));
  choose(/A dog\./);
  await screen.findByText("Because.");
  // Answered, and not yet gone past.
  await reloadWithAllPapers();
  await screen.findByRole("img", { name: "A fish." });
  expect(screen.queryByText("Because.")).toBeNull();
  choose(/A fish\./);
  await click("Next question");
  await screen.findByText("Because.");
  await click("See results");
  await screen.findByRole("heading", { name: "Retest results" });
  // The one answered wrongly, and no other.
  expect(screen.getByRole("img", { name: "A cat." })).toBeTruthy();
  expect(screen.queryByRole("img", { name: "A fish." })).toBeNull();
});

test("a photo sentence is never asked, having no answers to pick", async () => {
  await listed([PICTURE, SENTENCE]);
  await screen.findByText("1 missed HSK 1 question");
  cleanup();
  await open(1, retestAddress(1, [SENTENCE]));
  await screen.findByRole("tablist");
});

test("an ordinary quiz is used at once, without waiting for papers", () => {
  const quiz = { items: [], stimuli: [] };
  const seen: unknown[] = [];
  renderHook(() => {
    seen.push(useWithMocks(quiz, [QUIZ_GAP]));
  });
  expect(seen[0]).toEqual({ file: quiz, failed: false });
});
