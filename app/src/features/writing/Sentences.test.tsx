// Sentence practice: docs/writing.md §4 and §9. The tasks are read from the
// content file, so none is named here.

import { act, fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import cards1 from "../../../../data/content/words/hsk1.json";
import { hanziIn, pickTasks, tasksOf } from "./sentenceTasks";
import { button, click, open, param } from "./testing";

const box = () => screen.getByRole("textbox", { name: "Your sentence" });
const type = (value: string) => {
  fireEvent.change(box(), { target: { value } });
};
const checks = () =>
  screen.getAllByRole("listitem").map((item) => item.textContent);
const compare = () => button("Compare with a model sentence");
const nth = (level: number, n: number) => {
  const task = tasksOf(level)[n];
  if (!task) throw new Error("no task");
  return task;
};
const first = (level: number) => nth(level, 0);

const at = async (level = 3, search = "") => {
  await open(level, `/writing/sentences${search}`);
  await screen.findByRole("textbox");
};

test.each([1, 2, 3])("HSK %i takes five of its tasks at most", (level) => {
  const picked = pickTasks(level);
  expect(picked).toHaveLength(Math.min(5, tasksOf(level).length));
  expect(new Set(picked).size).toBe(picked.length);
  expect(picked.every((task) => task.level === level)).toBe(true);
});

test("only hanzi are counted", () => {
  expect(hanziIn("我 love 茶。3")).toBe(2);
});

test("an address without tasks is given a session", async () => {
  await at(3);
  const ids = param("tasks")?.split(",") ?? [];
  expect(ids).toHaveLength(5);
  expect(screen.getByText("SENTENCES · HSK 3")).toBeVisible();
  expect(screen.getByText("Sentence")).toBeVisible();
  expect(
    screen.getByRole("heading", { level: 1, name: "Sentence practice" }),
  ).toHaveFocus();
});

test("tasks of another level are not shown", async () => {
  await at(3, `?tasks=${first(1).id},nothing`);
  expect(param("tasks")).not.toContain(first(1).id);
});

test("below HSK 3 the word has its pinyin and the chip says practice", async () => {
  const task = first(1);
  await at(1, `?tasks=${task.id}`);
  const card = cards1.find((one) => one.id === task.wordId);
  expect(screen.getByText("Practice")).toBeVisible();
  expect(screen.getByText(card?.pinyin ?? "none")).toBeVisible();
  expect(screen.getByRole("img", { name: task.alt })).toHaveAttribute(
    "src",
    `/images/${task.image}`,
  );
});

test("at HSK 3 the word stands alone", async () => {
  const task = first(3);
  await at(3, `?tasks=${task.id}`);
  const pinyin = task.wordId.split("|")[1] ?? "none";
  expect(screen.queryByText(pinyin)).toBeNull();
});

test("the checks follow what is typed", async () => {
  const task = first(3);
  await at(3, `?tasks=${task.id}`);
  const long = `At least ${String(task.minHanzi)} characters`;
  expect(checks()).toEqual([
    `○ Uses ${task.word}: not yet`,
    `○ ${long}: not yet`,
  ]);
  type(task.word);
  expect(checks()[0]).toBe(`✓ Uses ${task.word}: done`);
  // Latin letters and marks are not characters.
  type("abcdefghij。。。。。。。。");
  expect(checks()[1]).toBe(`○ ${long}: not yet`);
  type("好".repeat(task.minHanzi));
  expect(checks()[1]).toBe(`✓ ${long}: done`);
});

test("comparing shows both sentences, and editing goes back", async () => {
  const task = first(3);
  await at(3, `?tasks=${task.id}`);
  expect(compare()).toHaveAttribute("aria-disabled", "true");
  type("   ");
  click("Compare with a model sentence");
  expect(box()).toBeVisible();
  // Too short and without the word: the model is shown all the same.
  type("我好");
  click("Compare with a model sentence");
  expect(screen.getByText("我好")).toBeVisible();
  expect(screen.getByText(task.modelSentence.hanzi)).toBeVisible();
  expect(screen.getByText(task.modelSentence.pinyin)).toBeVisible();
  expect(screen.getByText(task.modelSentence.english)).toBeVisible();
  expect(screen.getByText(/does not check your grammar yet/)).toBeVisible();
  expect(screen.getByRole("heading", { name: "Your sentence" })).toHaveFocus();
  click("Edit my sentence");
  expect(box()).toHaveValue("我好");
  expect(box()).toHaveFocus();
});

test("a session goes through its tasks and counts what was written", async () => {
  const [one, two] = [nth(3, 0), nth(3, 1)];
  await at(3, `?tasks=${one.id},${two.id}`);
  expect(screen.getByText("1 / 2")).toBeVisible();
  type("我好");
  click("Compare with a model sentence");
  // Twice for one sentence counts once.
  click("Edit my sentence");
  click("Compare with a model sentence");
  click("Next");
  expect(param("at")).toBe("1");
  expect(screen.getByText("2 / 2")).toBeVisible();
  expect(box()).toHaveValue("");
  type("你好");
  click("Compare with a model sentence");
  click("Finish");
  expect(screen.getByText("You wrote 2 sentences.")).toBeVisible();
  click("Practise again");
  expect(await screen.findByRole("textbox")).toHaveValue("");
  expect(param("at")).toBeNull();
  expect(param("wrote")).toBeNull();
});

test("the second tap of a double tap does nothing", async () => {
  await at(3);
  type("我好");
  fireEvent.click(compare(), { detail: 2 });
  expect(box()).toBeVisible();
  click("Compare with a model sentence");
  fireEvent.click(button("Next"), { detail: 2 });
  fireEvent.click(button("Edit my sentence"), { detail: 2 });
  expect(param("at")).toBeNull();
  expect(button("Next")).toBeVisible();
});

test("a reload keeps the place", async () => {
  const [one, two] = [nth(3, 0), nth(3, 1)];
  await at(3, `?tasks=${one.id},${two.id}&at=1&wrote=${one.id}`);
  expect(screen.getByText("2 / 2")).toBeVisible();
  expect(screen.getByRole("img", { name: two.alt })).toBeVisible();
});

test("a picture that cannot be loaded is said in words", async () => {
  const task = first(3);
  await at(3, `?tasks=${task.id}`);
  fireEvent.error(screen.getByRole("img", { name: task.alt }));
  expect(
    screen.getByText(`The picture could not be loaded. It shows: ${task.alt}`),
  ).toBeVisible();
});

test("Back leads to Writing, and the card there leads here", async () => {
  await open(3);
  fireEvent.click(await screen.findByRole("link", { name: /^Sentences/ }));
  await screen.findByRole("textbox");
  await act(async () => {
    click("Back to Writing");
    await Promise.resolve();
  });
  expect(
    await screen.findByRole("heading", { name: "Quick handwriting" }),
  ).toBeVisible();
});

test("below HSK 3 the card says it is optional", async () => {
  await open(2);
  expect(
    await screen.findByRole("link", { name: /^Sentences Optional practice/ }),
  ).toBeVisible();
});
