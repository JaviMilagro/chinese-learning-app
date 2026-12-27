// What a mock missed, with each explanation and where it goes (docs/test-me.md
// §5.4). The paper is the section's small made-up one.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test, vi } from "vitest";
import { signIn } from "../../../data/fake-supabase";
import { onboarded, setUpShell } from "../../../data/test-shell";
import type { TestItem } from "../../../lib/content-types";
import { paperOf } from "../paper";
import { mockResultRoutes } from "../results/routes";
import { item, testForm } from "../testPaper";

const WRITE = "hsk3-full-1/W1/1";
const SAY = "hsk3-full-1/L1/1";
const ORDER = "hsk3-full-1/W2/1";

const changed: Record<string, Partial<TestItem>> = {
  [WRITE]: {
    prompt: { ...item("W1", 1, "write_char_pinyin").prompt, gapPinyin: "ài" },
    review: review({
      destination: "writing",
      targetChar: "爱",
      oneLineExplanation: "爱 (ài): to love.",
    }),
  },
  [SAY]: {
    review: review({
      destination: "vocabulary",
      vocabWordId: "爱|ài",
      oneLineExplanation: "It is said of people and of things.",
    }),
  },
  [ORDER]: {
    review: review({ oneLineExplanation: "Place comes before the verb." }),
  },
};

function review(more: Partial<TestItem["review"]>): TestItem["review"] {
  return { ...item("W1", 1, "write_char_pinyin").review, ...more };
}

vi.mock("../papers", () => ({
  loadPaper: (formId: string) =>
    Promise.resolve(
      formId === "hsk3-full-1"
        ? paperOf({
            ...testForm,
            items: testForm.items.map((one) => ({
              ...one,
              ...changed[one.itemId],
            })),
          })
        : undefined,
    ),
}));

const shell = setUpShell("mock-review");

const saved = () =>
  [...shell.server.items(shell.me).values()]
    .map((row) => `${row.kind} ${row.item_key} ${row.source}`)
    .sort();
const retests = () => [...shell.server.retests(shell.me).keys()];

// A marked mock of HSK 3, as the device reads it on signing in.
async function open(missed: string[], formId = "hsk3-full-1") {
  const id = crypto.randomUUID();
  shell.server.profiles.set(shell.me, onboarded());
  shell.server.results(shell.me).set(id, {
    id,
    mode: "mock",
    level: 3,
    status: "final",
    created_at: "2026-03-01T00:00:00+00:00",
    total_items: 6,
    correct_items: 6 - missed.length,
    missed: missed.map((itemId) => ({
      itemId,
      answer: itemId === SAY ? null : "B",
    })),
    skills: null,
    asked: null,
    length: "full",
    delivery: "paper",
    form_id: formId,
    sections: [],
    parts: [],
    total: 100,
    passed: false,
    band: null,
  });
  await act(() => signIn(shell.client, shell.me));
  const router = createMemoryRouter(
    [...mockResultRoutes, { path: "/test", element: <p>Test Me</p> }],
    { initialEntries: [`/test/mock/results/${id}/review`] },
  );
  render(<RouterProvider router={router} />);
  return { id, router };
}
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const press = async (name: string | RegExp, detail = 1) => {
  const found = await button(name);
  fireEvent.click(found, { detail });
};
const items = () => screen.getAllByRole("listitem").map((li) => li.textContent);

test("each miss is named, placed and explained", async () => {
  await open([SAY, WRITE, ORDER]);
  await button("Save missed words");
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
    "Items missed · 3",
  );
  const [said, written, ordered] = items();
  expect(said).toContain("Listening · picture match · Question 1 · Left blank");
  expect(said).toContain("爱 ài");
  expect(said).toContain("It is said of people and of things.");
  // The explanation does not say the headword again.
  expect(written).toContain("爱 àito love.");
  expect(written).not.toContain("(ài):");
  expect(written).not.toContain("Left blank");
  expect(ordered).toContain("Writing · Question 1");
  expect(ordered).toContain("Place comes before the verb.");
});

test("a miss of the retest list has no button, and nothing goes there", async () => {
  await open([ORDER]);
  await screen.findByText("Place comes before the verb.");
  expect(
    screen.queryByRole("button", { name: /save|add to/i }),
  ).not.toBeInTheDocument();
});

test("one tap saves every missed word and character, and nothing else", async () => {
  await open([SAY, WRITE, ORDER]);
  await press("Save missed words");
  await button("Missed words saved ✓");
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
  expect(screen.getByRole("button", { name: /^Save to/ })).toBeTruthy();
});

test("one item's button saves that one", async () => {
  await open([SAY, WRITE]);
  await press(/^Add to Writing/);
  await button(/^Added to Writing/);
  await vi.waitFor(() => {
    expect(saved()).toEqual(["character 爱 saved_from_test"]);
  });
  await button("Save missed words");
});

test("a paper the app no longer has leaves the count and says so", async () => {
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
  const router = createMemoryRouter(mockResultRoutes, {
    initialEntries: ["/test/mock/results/nothing/review"],
  });
  render(<RouterProvider router={router} />);
  await screen.findByText("This result could not be found.");
  expect(router.state.location.pathname).toBe("/test/mock/results/nothing");
});
