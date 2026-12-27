// The feedback on a mock's written sentences (docs/test-me.md §8), with a
// made-up paper and made-up feedback.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test, vi } from "vitest";
import { signIn } from "../../../data/fake-supabase";
import { setUpShell } from "../../../data/test-shell";
import { scoreTone } from "../../../lib/theme";
import * as words from "../../../lib/words";
import { byId } from "../../../lib/levels";
import { paperOf } from "../paper";
import { mockResultRoutes } from "../results/routes";
import { item, testForm } from "../testPaper";
import type { Feedback } from "./feedback";
import { storeResult } from "./testing";

// The sentences the paper asks for, by number, and whether it can be had.
const paper = vi.hoisted(() => ({
  numbers: [] as number[],
  state: "here",
}));
vi.mock("../papers", () => ({
  loadPaper: () => {
    if (paper.state === "failed") return Promise.reject(new Error("offline"));
    if (paper.state === "gone") return Promise.resolve(undefined);
    return Promise.resolve(
      paperOf({
        ...testForm,
        items: [
          ...testForm.items.filter(
            (one) => one.type !== "write_photo_sentence",
          ),
          ...paper.numbers.map((n) =>
            item("W2", n, "write_photo_sentence", {
              prompt: {
                ...item("W2", n, "write_photo_sentence").prompt,
                givenWord: "参加",
                image: "exams/race.webp",
                alt: "A race.",
              },
            }),
          ),
        ],
      }),
    );
  },
}));

const feedback = (more: Partial<Feedback> = {}): Feedback => ({
  estimatedScore: 78,
  requiredWordUsed: true,
  criteria: [
    {
      id: "content",
      label: "Task & Content",
      score: 22,
      max: 25,
      note: "Says it.",
    },
    {
      id: "grammar",
      label: "Grammar & Accuracy",
      score: 10,
      max: 25,
      note: "",
    },
  ],
  correctedText: "我参加比赛了。",
  edits: [
    { original: "参加比赛", corrected: "参加比赛了", reason: "It is over." },
    { original: "", corrected: "了", reason: "Add it." },
  ],
  suggestedVocab: [
    { word: "爱", pinyin: "ài", level: 1, meanings: ["to love", "to like"] },
    // Another reading than the card's, and a level without cards.
    { word: "好", pinyin: "hào", level: 1, meanings: ["to be fond of"] },
    { word: "效果", pinyin: "xiàoguǒ", level: 4, meanings: ["effect"] },
  ],
  ...more,
});

const shell = setUpShell("mock-writing");
// What the next screen finds of its paper.
let state = "here";

async function open(
  sentences: [number, string, Feedback | null][],
  page = "/writing",
  asked = sentences.map(([n]) => n),
) {
  paper.numbers = asked;
  paper.state = state;
  state = "here";
  const id = storeResult(shell);
  for (const [n, answer_text, marks] of sentences) {
    const item_id = `hsk3-full-1/W2/${String(n)}`;
    shell.server.submissions(shell.me).set(`${id} ${item_id}`, {
      test_result_id: id,
      item_id,
      answer_text,
      feedback: marks,
    });
  }
  await act(() => signIn(shell.client, shell.me));
  const router = createMemoryRouter(mockResultRoutes, {
    initialEntries: [`/test/mock/results/${id}${page}`],
  });
  render(<RouterProvider router={router} />);
  return { id, router };
}
const main = () => document.body.textContent;
const headings = () =>
  screen.getAllByRole("heading", { level: 2 }).map((one) => one.textContent);
const card = (n: number) =>
  screen.getByRole("heading", { name: `Sentence ${String(n)}` }).closest("li")
    ?.textContent;
const toneOf = (element: Element | null | undefined) =>
  (element as HTMLElement).style.getPropertyValue("--tone-text");

test("each sentence shows its estimate, what was written and the changes", async () => {
  await open([[1, "我参加比赛。", feedback()]]);
  await screen.findByText("Word to use:", { exact: false });
  const score = screen.getByText("78 / 100");
  expect(toneOf(score)).toBe(scoreTone(78, byId(3).exam).text);
  expect(main()).toContain("Word to use: 参加");
  expect(main()).not.toContain("not in your sentence");
  expect(main()).toContain("我参加比赛。");
  expect(main()).toContain("Polished version");
  expect(main()).toContain("参加比赛 → 参加比赛了");
  expect(main()).toContain("(nothing) → 了");
  expect(main()).toContain("It is over.");
  fireEvent.click(screen.getByRole("button", { name: "Score breakdown" }));
  const content = screen.getByText("Task & Content").closest("li");
  expect(content?.textContent).toBe("Task & Content 22 / 25Says it.");
  expect(toneOf(content)).toBe(scoreTone(88, byId(3).exam).text);
  const grammar = screen.getByText("Grammar & Accuracy").closest("li");
  expect(grammar?.querySelector("p")).toBeNull();
  expect(toneOf(grammar)).toBe(scoreTone(40, byId(3).exam).text);
});

// docs/test-me.md §8: the caveat is said once, above the scores.
test("says once that the scores are estimates", async () => {
  await open([
    [1, "第一。", feedback()],
    [3, "第三。", feedback()],
  ]);
  const said = await screen.findByText("Estimated scores");
  expect(main().match(/Estimated/g)).toHaveLength(1);
  expect(
    said.compareDocumentPosition(screen.getAllByRole("list")[0] as Node) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);
  expect(screen.getAllByText("78 / 100")).toHaveLength(2);
});

test("says nothing of estimates where there is no score", async () => {
  await open([[1, "第一。", null]]);
  await screen.findByText("Not marked yet.");
  expect(main()).not.toContain("Estimated");
});

test("a sentence left as it was has no polished version", async () => {
  await open([
    [
      1,
      "我参加比赛了。",
      feedback({
        estimatedScore: 40,
        requiredWordUsed: false,
        edits: [],
        suggestedVocab: [],
      }),
    ],
  ]);
  await screen.findByText("Word to use:", { exact: false });
  expect(main()).toContain("not in your sentence");
  expect(toneOf(screen.getByText("40 / 100"))).toBe(
    scoreTone(40, byId(3).exam).text,
  );
  expect(main()).not.toContain("Polished version");
  expect(main()).not.toContain("Words to learn");
});

test("sentences are numbered as the paper does, the blank ones too", async () => {
  await open(
    [
      [10, "第十。", null],
      [3, "第三。", feedback()],
    ],
    "/writing",
    [1, 3, 10],
  );
  await screen.findByText("Not marked yet.");
  expect(headings()).toEqual(["Sentence 1", "Sentence 3", "Sentence 10"]);
  expect(card(1)).toBe("Sentence 1Word to use: 参加Left blank");
  expect(card(3)).toContain("第三。");
  expect(card(10)).toContain("第十。");
  expect(card(10)).not.toContain("/ 100");
});

test("without the paper it still says that the word was not used", async () => {
  state = "gone";
  await open([
    [10, "第十。", null],
    [3, "第三。", feedback({ requiredWordUsed: false })],
  ]);
  await screen.findByText("The word to use is not in your sentence.");
  expect(headings()).toEqual(["Sentence 3", "Sentence 10"]);
  expect(main()).not.toContain("Word to use:");
});

test("a paper that cannot be read offers to reload", async () => {
  state = "failed";
  await open([[1, "我参加比赛。", feedback()]]);
  await screen.findByText("The questions could not be loaded.");
  expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
});

test("a sentence with no word asked of it says nothing of one", async () => {
  state = "gone";
  await open([[1, "我参加比赛。", feedback({ requiredWordUsed: null })]]);
  await screen.findByText("78 / 100");
  expect(main()).not.toContain("word to use");
});

test("each change is listed, and only its Chinese is read as Chinese", async () => {
  await open([
    [
      1,
      "我参加比赛的。",
      feedback({
        edits: [{ original: "的", corrected: "", reason: "Not needed." }],
      }),
    ],
  ]);
  const list = await screen.findByRole("list", { name: "What changed" });
  const line = list.querySelector("p");
  expect(line?.textContent).toBe("的 → (nothing)");
  expect(line?.getAttribute("lang")).toBeNull();
  expect(
    [...(line?.querySelectorAll('[lang="zh-CN"]') ?? [])].map(
      (part) => part.textContent,
    ),
  ).toEqual(["的"]);
});

test("a word whose list cannot be fetched has no button, the rest have", async () => {
  const found = words.findWord;
  const lookup = vi
    .spyOn(words, "findWord")
    .mockImplementation((id, level) =>
      level === 3 ? Promise.reject(new Error("offline")) : found(id, level),
    );
  await open([
    [
      1,
      "我参加比赛。",
      feedback({
        suggestedVocab: [
          { word: "爱", pinyin: "ài", level: 1, meanings: ["to love"] },
          { word: "该", pinyin: "gāi", level: 3, meanings: ["should"] },
        ],
      }),
    ],
  ]);
  await screen.findByRole("button", { name: "Save to Vocabulary: 爱" });
  expect(screen.getAllByRole("button", { name: /Save to/ })).toHaveLength(1);
  lookup.mockRestore();
});

test("a word suggested twice has one row", async () => {
  const word = {
    word: "爱",
    pinyin: "ài",
    level: 1 as const,
    meanings: ["to love"],
  };
  await open([
    [1, "我参加比赛。", feedback({ suggestedVocab: [word, { ...word }] })],
  ]);
  await screen.findByRole("button", { name: /Save to/ });
  expect(screen.getAllByText("爱")).toHaveLength(1);
});

test("saving keeps the button pressed, with the focus, at the word's level", async () => {
  await open([
    [
      1,
      "我参加比赛。",
      feedback({
        suggestedVocab: [
          { word: "该", pinyin: "gāi", level: 3, meanings: ["should"] },
        ],
      }),
    ],
  ]);
  const save = await screen.findByRole("button", { name: /Save to/ });
  save.focus();
  fireEvent.click(save, { detail: 1 });
  await vi.waitFor(() => {
    expect(
      [...shell.server.items(shell.me).values()].map((row) => [
        row.item_key,
        row.level,
      ]),
    ).toEqual([["该|gāi", 3]]);
  });
  // The saved row has been read again.
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  expect(screen.getByRole("button", { name: /Saved to/ })).toBe(save);
  expect(document.activeElement).toBe(save);
});

test("only a suggested word with a card of that reading can be saved", async () => {
  await open([[1, "我参加比赛。", feedback()]]);
  const save = await screen.findByRole("button", { name: /Save to/ });
  expect(screen.getAllByRole("button", { name: /Save to/ })).toHaveLength(1);
  expect(save.getAttribute("aria-label")).toBe("Save to Vocabulary: 爱");
  expect(main()).toContain("to love, to like");
  fireEvent.click(save, { detail: 1 });
  await screen.findByRole("button", { name: /Saved to/ });
  await vi.waitFor(() => {
    expect(
      [...shell.server.items(shell.me).values()].map((row) => row.item_key),
    ).toEqual(["爱|ài"]);
  });
});

test("with no written sentence the screen says so", async () => {
  await open([]);
  await screen.findByText("There is no written sentence to give feedback on.");
});

test("the score report leads here once a sentence has its feedback", async () => {
  const { id, router } = await open([[1, "我参加比赛。", feedback()]], "");
  const link = await screen.findByRole("button", { name: "Writing feedback" });
  fireEvent.click(link, { detail: 2 });
  expect(router.state.location.pathname).toBe(`/test/mock/results/${id}`);
  fireEvent.click(link, { detail: 1 });
  await screen.findByRole("heading", { name: "Writing feedback", level: 1 });
});

test("without feedback the report offers none", async () => {
  await open([[1, "我参加比赛。", null]], "");
  await screen.findByRole("button", { name: "Done" });
  await screen.findByText("Estimated score");
  expect(screen.queryByRole("button", { name: "Writing feedback" })).toBeNull();
});

test("a written sentence has its picture beside it, a blank one none", async () => {
  await open([[1, "我参加比赛。", feedback()]], "/writing", [1, 2]);
  await screen.findByRole("heading", { name: "Sentence 2" });
  const pictures = screen.getAllByRole("img", { name: "A race." });
  expect(pictures).toHaveLength(1);
  expect(card(2)).toContain("Left blank");
  expect(pictures[0]?.getAttribute("src")).toContain("exams/race.webp");
});
