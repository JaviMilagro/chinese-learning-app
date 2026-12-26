// The Test Me hub: docs/test-me.md §1, §4.1 and §10.

import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { onboarded } from "../../data/test-shell";
import { skillLabel } from "./picks";
import * as files from "./quizFile";
import { quizOfLevel } from "./quizFile";
import { open, shell } from "./testing";

const button = (name: string | RegExp) => screen.findByRole("button", { name });
const click = async (name: string | RegExp) => {
  fireEvent.click(await button(name));
};
const pressed = async (group: string) =>
  within(await screen.findByRole("group", { name: group }))
    .getAllByRole("button", { pressed: true })
    .map((b) => b.textContent.replace("✓", ""));
const skills = async () =>
  within(await screen.findByRole("group", { name: "Skills" }))
    .getAllByRole("button")
    .map((b) => b.textContent.replace("✓", ""));

test("a learner starts with ten questions and every skill of the level", async () => {
  await open(1);
  expect(await pressed("Number of questions")).toEqual(["10"]);
  const all = ["Reading & Vocab", "Pinyin & Tones", "Sentences", "Listening"];
  expect(await skills()).toEqual(all);
  expect(await pressed("Skills")).toEqual(all);
  expect(await button("Start 10-question HSK 1 quiz")).toBeInTheDocument();
});

test("Start names the level, the number and the ticked skills in the address", async () => {
  await open(1);
  await click("5");
  await click(/Listening/);
  await click(/Sentences/);
  await click("Start 5-question HSK 1 quiz");
  expect(location.pathname).toBe("/test/quiz");
  expect(Object.fromEntries(new URLSearchParams(location.search))).toEqual({
    level: "1",
    n: "5",
    skills: "reading,pinyin",
  });
});

test("the second tap of a double tap does not start", async () => {
  await open(1);
  fireEvent.click(await button(/^Start/), { detail: 2 });
  expect(location.pathname).toBe("/test");
});

test("the last ticked skill stays ticked", async () => {
  await open(1, "/test?skills=listening");
  await click(/Listening/);
  expect(await pressed("Skills")).toEqual(["Listening"]);
});

test.each(["?skills=&n=7", "?skills=chars,nothing&n=ten"])(
  "picks that are not valid (%s) mean the usual ones",
  async (search) => {
    await open(1, `/test${search}`);
    expect(await pressed("Number of questions")).toEqual(["10"]);
    expect(await pressed("Skills")).toHaveLength(4);
  },
);

test("another level starts with every skill, and keeps the number", async () => {
  await open(2, "/test?n=20&skills=listening");
  await click("HSK level: HSK 2");
  await click("HSK 1");
  expect(await button("Start 20-question HSK 1 quiz")).toBeInTheDocument();
  expect(await pressed("Skills")).toHaveLength(4);
});

test("a level with no questions yet has no Start button", async () => {
  await open(2);
  expect(
    await screen.findByText("Questions for HSK 2 are coming later."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Start/ })).toBeNull();
});

test("a locked level says how to unlock it", async () => {
  await open(1);
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    hsk_level: 1,
    highest_unlocked_level: 1,
  });
  shell.restart();
  await click("HSK level: HSK 1");
  await click(/HSK 2.*Locked/);
  expect(await screen.findByText(/to unlock HSK 2/)).toBeInTheDocument();
});

test.each([
  ["HSK Mock", "mock"],
  ["HSK Speaking", "speaking"],
])("the %s tab is coming later, with nothing to tap", async (name, tab) => {
  await open(1);
  fireEvent.click(await screen.findByRole("tab", { name }));
  expect(location.search).toBe(`?tab=${tab}`);
  const panel = screen.getByRole("tabpanel");
  expect(panel).toHaveTextContent("Coming later");
  expect(within(panel).queryByRole("button")).toBeNull();
  expect(within(panel).queryByRole("link")).toBeNull();
});

test("there are no cards before a quiz and without missed items", async () => {
  await open(1);
  await button(/^Start/);
  expect(screen.queryByRole("link")).toBeNull();
});

const result = (id: string, correct: number, total: number) => ({
  id,
  mode: "quiz" as const,
  level: 1,
  status: "final" as const,
  created_at: "2026-03-01T00:00:00+00:00",
  total_items: total,
  correct_items: correct,
  missed: [],
  skills: ["reading"],
  length: null,
  delivery: null,
  form_id: null,
  sections: null,
  parts: null,
  total: null,
  passed: null,
  band: null,
});

test("the last quiz of the level is shown with its score", async () => {
  shell.server.results(shell.me).set("a", result("a", 2, 3));
  await open(1);
  const link = await screen.findByRole("link", { name: /Last HSK 1 quiz/ });
  // A browser reads a space after the score, whose tile is a box of its own.
  expect(link).toHaveAccessibleName(/^67% ?Last HSK 1 quiz 2 of 3 right$/);
  expect(link).toHaveAttribute("href", "/test/quiz/results?level=1");
});

test("Retest counts the level's listed questions that still exist", async () => {
  const list = shell.server.retests(shell.me);
  for (const item_id of [
    "hsk1-qq-order-mother",
    "hsk1-qq-reply-time",
    // A mock's item, and another level's.
    "hsk1-mini-1/L1/1",
    "hsk2-qq-anything",
  ])
    list.set(item_id, {
      item_id,
      level: Number(item_id[3]),
      added_at: "2026-03-01T00:00:00+00:00",
    });
  await open(1);
  await vi.waitFor(() => {
    expect(
      screen.getByRole("link", { name: /Retest missed/ }),
    ).toHaveAccessibleName("Retest missed 2 missed HSK 1 questions");
  });
});

test("picking changes the address in place, so that Back leaves the hub", async () => {
  await open(1);
  const entries = history.length;
  await click("5");
  await click(/Listening/);
  fireEvent.click(screen.getByRole("tab", { name: "HSK Mock" }));
  fireEvent.click(screen.getByRole("tab", { name: "Quick Quiz" }));
  expect(history.length).toBe(entries);
  // The first tab is the hub's own address.
  expect(new URLSearchParams(location.search).has("tab")).toBe(false);
});

test("HSK 3 and above call the sentence questions by their other name", () => {
  expect(skillLabel("grammar", 2)).toBe("Sentences");
  expect(skillLabel("grammar", 3)).toBe("Grammar & Order");
});

test("Retest counts only what was listed at the level picked", async () => {
  const list = shell.server.retests(shell.me);
  for (const [item_id, level] of [
    ["hsk1-qq-order-mother", 1],
    ["hsk1-qq-reply-time", 2],
  ] as const)
    list.set(item_id, {
      item_id,
      level,
      added_at: "2026-03-01T00:00:00+00:00",
    });
  await open(1);
  await vi.waitFor(() => {
    expect(
      screen.getByRole("link", { name: /Retest missed/ }),
    ).toHaveAccessibleName("Retest missed 1 missed HSK 1 question");
  });
});

test("with fewer questions than asked, it says how many there are", async () => {
  const file = await quizOfLevel(1);
  vi.spyOn(files, "quizOfLevel").mockResolvedValue({
    stimuli: [],
    items: (file?.items ?? []).slice(0, 3),
  });
  await open(1);
  expect(
    await screen.findByText("There are only 3 questions for these skills."),
  ).toBeInTheDocument();
  expect(await button("Start 3-question HSK 1 quiz")).toBeInTheDocument();
});
