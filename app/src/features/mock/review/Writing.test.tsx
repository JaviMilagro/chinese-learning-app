// The feedback on a mock's written sentences (docs/test-me.md §8), with a
// made-up paper and made-up feedback.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test, vi } from "vitest";
import { signIn } from "../../../data/fake-supabase";
import { setUpShell } from "../../../data/test-shell";
import { scoreTone } from "../../../lib/theme";
import { byId } from "../../../lib/levels";
import { paperOf } from "../paper";
import { mockResultRoutes } from "../results/routes";
import { testForm } from "../testPaper";
import type { Feedback } from "./feedback";
import { storeResult } from "./testing";

vi.mock("../papers", () => ({
  loadPaper: () =>
    Promise.resolve(
      paperOf({
        ...testForm,
        items: testForm.items.map((one) => ({
          ...one,
          prompt: { ...one.prompt, givenWord: "参加" },
        })),
      }),
    ),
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

async function open(
  sentences: [number, string, Feedback | null][],
  page = "/writing",
) {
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
const toneOf = (element: Element | null | undefined) =>
  (element as HTMLElement).style.getPropertyValue("--tone-text");

test("each sentence shows its estimate, what was written and the changes", async () => {
  await open([[1, "我参加比赛。", feedback()]]);
  await screen.findByText("Word to use:", { exact: false });
  const score = screen.getByText("Estimated 78 / 100");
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
  expect(toneOf(screen.getByText("Estimated 40 / 100"))).toBe(
    scoreTone(40, byId(3).exam).text,
  );
  expect(main()).not.toContain("Polished version");
  expect(main()).not.toContain("Words to learn");
});

test("sentences come in the paper's order, and one not marked says so", async () => {
  await open([
    [10, "第十。", null],
    [2, "第二。", feedback()],
  ]);
  await screen.findByText("Not marked yet.");
  const [first, second] = screen.getAllByRole("heading", { level: 2 });
  expect(first?.closest("li")?.textContent).toContain("第二。");
  expect(second?.closest("li")?.textContent).toContain("第十。");
  expect(second?.closest("li")?.textContent).not.toContain("Estimated");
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
