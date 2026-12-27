// What a mock missed, by section, with what was asked, the answers and where
// each goes (docs/test-me.md §5.4, §7). The paper is made up.

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test, vi } from "vitest";
import { submitMock } from "../../../data/functions";
import { signIn } from "../../../data/fake-supabase";
import { onboarded, setUpShell } from "../../../data/test-shell";
import type { MockForm, TestItem } from "../../../lib/content-types";
import * as words from "../../../lib/words";
import { paperOf } from "../paper";
import { mockResultRoutes } from "../results/routes";
import { item, testForm } from "../testPaper";
import { storeResult } from "./testing";

const SAY = "hsk3-full-1/L1/1";
const HEARD = "hsk3-full-1/L2/1";
const GAP = "hsk3-full-1/R2/1";
const ORDER = "hsk3-full-1/R2/2";
const WRITE = "hsk3-full-1/W1/1";
const PART = "hsk3-full-1/W1/2";
const PICTURED = "hsk3-full-1/L3/1";

const picture = (key: "A" | "B" | "C", alt: string) => ({
  key,
  word: null,
  pinyin: null,
  meaning: null,
  image: `mock/${key}.webp`,
  alt,
});

const review = (more: Partial<TestItem["review"]>): TestItem["review"] => ({
  ...item("W1", 1, "write_char_pinyin").review,
  ...more,
});
const prompt = (more: Partial<TestItem["prompt"]>): TestItem["prompt"] => ({
  ...item("W1", 1, "write_char_pinyin").prompt,
  ...more,
});
const answer = (more: Partial<TestItem["answer"]>): TestItem["answer"] => ({
  ...item("W1", 1, "write_char_pinyin").answer,
  ...more,
});

const changed: Record<string, Partial<TestItem>> = {
  [PICTURED]: {
    options: [
      picture("A", "One egg."),
      picture("B", "One roll."),
      picture("C", "Three rolls."),
    ],
    answer: answer({ correctKey: "A" }),
    // A recording of its own, as every listening item has.
    audio: testForm.items[0]?.audio,
  },
  [SAY]: {
    review: review({
      destination: "vocabulary",
      vocabWordId: "爱|ài",
      oneLineExplanation: "It is said of people and of things.",
    }),
  },
  [HEARD]: {
    options: [
      { key: "A", word: "明天", pinyin: "míngtiān", meaning: "tomorrow" },
      { key: "B", word: "今天", pinyin: "jīntiān", meaning: "today" },
    ],
    answer: answer({ correctKey: "B" }),
    review: review({ transcriptPinyin: "Nǐ hǎo ma?" }),
  },
  [GAP]: {
    prompt: prompt({
      hanzi: "他病了，____没来。",
      tokensWithPinyin: [{ hanzi: "病", pinyin: "bìng" }],
    }),
    review: review({
      oneLineExplanation: "所以 (suǒyǐ): gives the result.",
      transcriptPinyin: "Never shown for a text.",
    }),
  },
  [ORDER]: {
    stimulusId: "hsk3-full-1/R2/s2",
    prompt: prompt({
      image: "mock/asked.webp",
      alt: "Two friends.",
      tiles: [
        { hanzi: "好", pinyin: "hǎo" },
        { hanzi: "我", pinyin: "wǒ" },
      ],
    }),
    answer: answer({ correctKey: null, correctOrder: ["我", "好"] }),
  },
  [PART]: {
    stimulusId: "hsk3-full-1/W1/s1",
    type: "write_component",
    prompt: prompt({ gapPinyin: "shuō" }),
    answer: answer({ correctKey: "A", targetChar: "说" }),
    review: review({ destination: "writing", targetChar: "说" }),
  },
  [WRITE]: {
    prompt: prompt({ gapPinyin: "ài" }),
    answer: answer({ correctKey: null, targetChar: "爱" }),
    review: review({
      destination: "writing",
      targetChar: "爱",
      oneLineExplanation: "爱 (ài): to love.",
    }),
  },
};

const form: MockForm = {
  ...testForm,
  stimuli: [
    ...testForm.stimuli.map((one) => {
      if (one.stimulusId === "hsk3-full-1/L1/s1")
        return {
          ...one,
          bank: [
            {
              letter: "A" as const,
              image: "mock/a.webp",
              alt: "A book on a table.",
              isSpare: false,
            },
            {
              letter: "B" as const,
              image: "mock/b.webp",
              alt: "A cup.",
              isSpare: false,
            },
            {
              letter: "C" as const,
              image: "mock/c.webp",
              alt: "A pen.",
              isSpare: true,
            },
          ],
        };
      if (one.stimulusId === "hsk3-full-1/R2/s1")
        return {
          ...one,
          bank: [
            {
              letter: "A" as const,
              tokensWithPinyin: [{ hanzi: "所以", pinyin: "suǒyǐ" }],
              isSpare: false,
            },
            {
              letter: "B" as const,
              tokensWithPinyin: [
                { hanzi: "虽", pinyin: "suī" },
                { hanzi: "然", pinyin: "rán" },
              ],
              isSpare: false,
            },
          ],
        };
      return one;
    }),
    {
      stimulusId: "hsk3-full-1/W1/s1",
      level: 3,
      section: "writing",
      part: "W1",
      kind: "bank_words",
      audio: null,
      passage: null,
      bank: [
        { letter: "A", word: "讠", isSpare: false },
        { letter: "B", word: "女", isSpare: false },
      ],
      mediaAssets: [],
    },
    {
      stimulusId: "hsk3-full-1/R2/s2",
      level: 3,
      section: "reading",
      part: "R2",
      kind: "reading_passage",
      audio: null,
      passage: { hanzi: "他们是朋友。", tokensWithPinyin: null },
      bank: null,
      mediaAssets: [],
    },
  ],
  items: [
    ...testForm.items,
    item("W1", 2, "write_component"),
    item("L3", 1, "listen_pic_choice"),
  ].map((one) => ({
    ...one,
    ...changed[one.itemId],
  })),
};

vi.mock("../papers", () => ({
  loadPaper: (formId: string) =>
    Promise.resolve(formId === "hsk3-full-1" ? paperOf(form) : undefined),
}));

const shell = setUpShell("mock-review");

const saved = () =>
  [...shell.server.items(shell.me).values()]
    .map((row) => `${row.kind} ${row.item_key} ${row.source}`)
    .sort();
const retests = () => [...shell.server.retests(shell.me).keys()];
const given: Record<string, string | null> = {
  [SAY]: null,
  [HEARD]: "A",
  [GAP]: "B",
  [ORDER]: "好我",
  [WRITE]: "",
  [PART]: "B",
};

function show(path: string) {
  const router = createMemoryRouter(
    [...mockResultRoutes, { path: "/test", element: <p>Test Me</p> }],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

// A marked mock of HSK 3, as the device reads it on signing in.
async function open(
  missed: string[],
  formId = "hsk3-full-1",
  answers: Record<string, string | null> = given,
) {
  const id = storeResult(shell, {
    correct_items: 6 - missed.length,
    missed: missed.map((itemId) => ({
      itemId,
      answer: answers[itemId] ?? null,
    })),
    form_id: formId,
  });
  await act(() => signIn(shell.client, shell.me));
  return { id, router: show(`/test/mock/results/${id}/review`) };
}
// The Chinese and pinyin beside one of the two buttons that play.
const beside = (found: HTMLElement, label: string) =>
  [
    ...(within(found)
      .getByRole("button", { name: `Listen: ${label}` })
      .parentElement?.querySelectorAll("p") ?? []),
  ].map((line) => line.textContent);
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const press = async (name: string | RegExp, detail = 1) => {
  const found = await button(name);
  fireEvent.click(found, { detail });
};
const rows = () => screen.findAllByRole("listitem");
// Opens one row and gives it.
async function row(number: number) {
  const found = (await rows())[number];
  if (!found) throw new Error("no such row");
  fireEvent.click(within(found).getByRole("button", { expanded: false }));
  return found;
}

test("misses stand by section, closed, each with its right answer", async () => {
  await open([SAY, HEARD, GAP, ORDER, WRITE]);
  await rows();
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual([
    "Listening · 2 missed",
    "Reading · 2 missed",
    "Writing · 1 missed",
  ]);
  expect(screen.queryByText(/no longer available/)).toBeNull();
  const toggles = screen.getAllByRole("button", { expanded: false });
  expect(toggles.map((one) => one.textContent.trim())).toEqual(
    [
      "Question 1 · picture match · Left blank Right answer: ",
      "Question 1 · dialogues Right answer: 今天 jīntiān",
      "Question 1 · word bank Right answer: 所以 suǒyǐ",
      "Question 2 · word bank Right answer: 我好 wǒ hǎo",
      "Question 1 Right answer: 爱 ài",
    ].map((text) => text.trim()),
  );
  expect(
    within(toggles[0] as HTMLElement)
      .getByRole("img")
      .getAttribute("alt"),
  ).toBe("A book on a table.");
});

// The pictures of an opened row: what each shows and what it is marked.
const pictures = (found: HTMLElement) =>
  within(found)
    .getAllByRole("listitem")
    .map((one) => [
      within(one).getByRole("img").getAttribute("alt"),
      one.textContent,
    ]);

test.each([
  ["another picked", "B", ["Right answer", "", "Your answer"]],
  ["left blank", null, ["Right answer", "", ""]],
])("all three pictures of a question show, %s", async (_, picked, marks) => {
  // The right one is A. Picked, where one was, is C.
  await open([PICTURED], "hsk3-full-1", { [PICTURED]: picked && "C" });
  const found = await row(0);
  expect(pictures(found)).toEqual([
    ["One egg.", marks[0]],
    ["One roll.", marks[1]],
    ["Three rolls.", marks[2]],
  ]);
  // Not said a second time under them.
  expect(found.textContent).not.toContain("Your answer:");
});

test("a question of a picture bank shows the right one and the one picked", async () => {
  await open([SAY], "hsk3-full-1", { [SAY]: "B" });
  const found = await row(0);
  expect(
    within(found)
      .getAllByRole("img")
      .map((one) => one.getAttribute("alt")),
  ).toEqual(["A book on a table.", "A cup."]);
});

test("a recording opens to its script, its pinyin and a way to hear it", async () => {
  await open([HEARD]);
  const found = await row(0);
  expect(found.textContent).toContain("你好。");
  expect(found.textContent).toContain("Nǐ hǎo ma?");
  expect(
    within(found).getByRole("button", { name: "Listen: the recording" }),
  ).toBeTruthy();
  expect(
    within(found).getByRole("button", { name: "Listen: the question" }),
  ).toBeTruthy();
  expect(found.textContent).toContain("Your answer: 明天 míngtiān");
});

test("a text opens to its sentence, the choice made and the explanation", async () => {
  await open([GAP]);
  const found = await row(0);
  // Over the sentence, its pinyin.
  expect(found.textContent).toContain("bìng");
  expect(found.textContent).toContain("Your answer: 虽然 suī rán");
  // The explanation does not say the headword again.
  expect(found.textContent).toContain("gives the result.");
  expect(found.textContent).not.toContain("(suǒyǐ):");
  expect(found.textContent).not.toContain("Never shown");
});

test("an order opens to its text, picture and words, and the order given", async () => {
  await open([ORDER]);
  const found = await row(0);
  expect(found.textContent).toContain("他们是朋友。");
  expect(within(found).getByRole("img", { name: "Two friends." })).toBeTruthy();
  expect(found.textContent).toContain("好 / 我");
  expect(found.textContent).toContain("Your answer: 好我");
});

test("a part is said with its character, beside the one chosen", async () => {
  await open([PART]);
  const found = await row(0);
  expect(found.textContent).toContain("Right answer: 讠 in 说 shuō");
  expect(found.textContent).toContain("Your answer: 女");
  expect(within(found).getAllByText("女")[0]?.getAttribute("lang")).toBe(
    "zh-CN",
  );
});

test("the question's pinyin stands under the question, not the dialogue", async () => {
  const said = form.items.find((one) => one.itemId === HEARD)?.review;
  if (!said) throw new Error("no such item");
  const before = said.transcriptPinyin;
  said.transcriptPinyin = "Nǐ hǎo ma? Wèn: Tā zài nǎr?";
  await open([HEARD]);
  const found = await row(0);
  said.transcriptPinyin = before;
  expect(beside(found, "the recording")).toEqual(["你好。", "Nǐ hǎo ma?"]);
  expect(beside(found, "the question")).toEqual(["你好。", "Wèn: Tā zài nǎr?"]);
});

test("with no pinyin of its own, the question has none", async () => {
  await open([HEARD]);
  const found = await row(0);
  expect(beside(found, "the question")).toEqual(["你好。"]);
});

test("a recording alone keeps all of its pinyin", async () => {
  const heard = form.items.find((one) => one.itemId === HEARD);
  if (!heard) throw new Error("no such item");
  const { audio, review: said } = heard;
  const before = said.transcriptPinyin;
  delete heard.audio;
  said.transcriptPinyin = "Nǐ hǎo ma? Wèn: Tā zài nǎr?";
  await open([HEARD]);
  const found = await row(0);
  if (audio) heard.audio = audio;
  said.transcriptPinyin = before;
  expect(beside(found, "the recording")).toEqual([
    "你好。",
    "Nǐ hǎo ma? Wèn: Tā zài nǎr?",
  ]);
});

test("a drawing that was wrong is only said not to be right", async () => {
  await open([WRITE]);
  const found = await row(0);
  expect(found.textContent).toContain("Your answer: not right");
});

test("a blank has no answer of its own", async () => {
  await open([SAY]);
  const found = await row(0);
  expect(found.textContent).not.toContain("Your answer");
});

test("a miss of the retest list is added by its own button", async () => {
  await open([ORDER]);
  await row(0);
  // There is no word here to save with the others.
  expect(
    screen.queryByRole("button", { name: /Save missed/ }),
  ).not.toBeInTheDocument();
  await press("Add to Retest: question 2");
  await button("Added to Retest: question 2");
  await vi.waitFor(() => {
    expect(retests()).toEqual([ORDER]);
  });
  expect(saved()).toEqual([]);
});

test("one tap saves every missed word and character, and nothing else", async () => {
  await open([SAY, HEARD, WRITE]);
  const all = await button("Save missed words");
  // Above the list.
  expect(
    all.compareDocumentPosition(screen.getAllByRole("listitem")[0] as Node),
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  await press("Save missed words");
  const done = await button("Missed words saved ✓");
  expect(done.getAttribute("aria-disabled")).toBe("true");
  await vi.waitFor(() => {
    expect(saved()).toEqual([
      "character 爱 saved_from_test",
      "word 爱|ài saved_from_test",
    ]);
  });
  expect(retests()).toEqual([]);
});

test("the second tap of a double tap saves nothing", async () => {
  await open([SAY]);
  await press("Save missed words", 2);
  // A word tapped shows as saved at once.
  expect(
    screen.getByRole("button", { name: "Save missed words" }),
  ).toBeTruthy();
});

test("one item's button saves that one", async () => {
  await open([SAY, WRITE]);
  await row(1);
  await press(/^Add to Writing/);
  await button(/^Added to Writing/);
  await vi.waitFor(() => {
    expect(saved()).toEqual(["character 爱 saved_from_test"]);
  });
  await button("Save missed words");
});

test("the word lists are asked for on opening, so that a tap does not wait", async () => {
  const lists = vi.spyOn(words, "wordsOfLevel");
  await open([HEARD]);
  await rows();
  // The lists are asked for in an effect, which may run after the rows show.
  await vi.waitFor(() => {
    expect(lists.mock.calls.map(([level]) => level)).toEqual(
      expect.arrayContaining([2, 3]),
    );
  });
});

test("a question the app no longer has is counted apart", async () => {
  await open([HEARD, "hsk3-full-1/R9/1"]);
  await screen.findByText("1 question is no longer available.");
  expect((await rows()).length).toBe(1);
});

test("a paper the app no longer has says so of them all", async () => {
  await open([SAY, WRITE], "hsk3-full-9");
  await screen.findByText("2 questions are no longer available.");
  expect(screen.queryByRole("button", { name: /Save/ })).toBeNull();
});

test("nothing missed is said", async () => {
  await open([]);
  await screen.findByText("No questions missed.");
});

test("Done and Back lead to the score report", async () => {
  const { id, router } = await open([]);
  await press("Done", 2);
  expect(router.state.location.pathname).toContain("/review");
  await press("Done");
  await vi.waitFor(() => {
    expect(router.state.location.pathname).toBe(`/test/mock/results/${id}`);
  });
});

test("an address with no result leads to the report, which says so", async () => {
  shell.server.profiles.set(shell.me, onboarded());
  await act(() => signIn(shell.client, shell.me));
  const router = show("/test/mock/results/nothing/review");
  await screen.findByText("This result could not be found.");
  expect(router.state.location.pathname).toBe("/test/mock/results/nothing");
});

test("a mock still to be sent leads to the report, which says where it is", async () => {
  vi.stubEnv("VITE_API_URL", "https://api.test");
  shell.server.profiles.set(shell.me, onboarded());
  await act(() => signIn(shell.client, shell.me));
  shell.server.state.offline = true;
  const id = crypto.randomUUID();
  await act(() =>
    submitMock({
      id,
      level: 3,
      length: "full",
      delivery: "paper",
      formId: "hsk3-full-1",
      answers: [],
    }),
  );
  const router = show(`/test/mock/results/${id}/review`);
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(`/test/mock/results/${id}`);
  });
});
