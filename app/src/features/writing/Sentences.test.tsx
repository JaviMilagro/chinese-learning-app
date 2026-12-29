// Sentence practice: docs/writing.md §4 and §9. The tasks are read from the
// content file, so none is named here.

import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import cards1 from "../../../../data/content/words/hsk1.json";
import cards3 from "../../../../data/content/words/hsk3.json";
import { fingerTap } from "../../lib/test-touch";
import { pickTasks, tasksOf, usesWord } from "./sentenceTasks";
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
// An HSK 3 task whose word is two characters or more and of this kind.
const of = (pos: string) => {
  const task = tasksOf(3).find(
    (one) =>
      Array.from(one.word).length > 1 &&
      cards3.some((card) => card.id === one.wordId && card.pos === pos),
  );
  if (!task) throw new Error("no task");
  return task;
};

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

test.each([
  ["他们昨天搬了家。", "搬家", true],
  ["我拍了一张照。", "拍照", true],
  ["他发高烧了。", "发烧", true],
  ["我们开了一个会。", "开会", true],
  ["他开了3个会。", "开会", true],
  ["他搬一二三四家", "搬家", true],
  ["他搬一二三四五家", "搬家", false],
  ["家里要搬", "搬家", false],
  ["我们一起喝茶。", "搬家", false],
  ["搬", "搬家", false],
  // Marks that are not hanzi are not counted among the four.
  ["他搬一々々々々家", "搬家", true],
  ["他搬，家很远", "搬家", false],
  ["他搬。家很远", "搬家", false],
  ["他搬\n家", "搬家", false],
  // The first 打 is too far from 话; a later one is not.
  ["打球打了很久以后打电话", "打电话", true],
  ["打了一个很长的电话", "打电话", false],
])("%s uses %s: %s", (text, word, used) => {
  expect(usesWord(text, word, true)).toBe(used);
});

test("a word that may not be split stands together", () => {
  expect(usesWord("今天很生气", "天气", false)).toBe(false);
  expect(usesWord("今天天气很好", "天气", false)).toBe(true);
});

test("an address without tasks is given a session", async () => {
  await at(3);
  const ids = param("tasks")?.split(",") ?? [];
  expect(ids).toHaveLength(5);
  expect(screen.getByText("SENTENCES · HSK 3")).toBeVisible();
  // The header and the title say what this is: the card does not.
  expect(screen.queryByText(/^(Sentence|Practice)$/)).toBeNull();
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { level: 1, name: "Sentence practice" }),
    ).toHaveFocus();
  });
});

test("tasks of another level are not shown", async () => {
  await at(3, `?tasks=${first(1).id},nothing`);
  expect(param("tasks")).not.toContain(first(1).id);
});

test("below HSK 3 the word has its pinyin", async () => {
  const task = first(1);
  await at(1, `?tasks=${task.id}`);
  const card = cards1.find((one) => one.id === task.wordId);
  expect(screen.queryByText(/^(Sentence|Practice)$/)).toBeNull();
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
  const long = `At least ${String(task.minHanzi)} Chinese characters`;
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

test("the screen's checks count hanzi and let the word be split", async () => {
  const task = of("verb");
  await at(3, `?tasks=${task.id}`);
  type("我们都很好");
  expect(checks()[0]).toBe(`○ Uses ${task.word}: not yet`);
  type(Array.from(task.word).join("了"));
  expect(checks()[0]).toBe(`✓ Uses ${task.word}: done`);
  // 々 repeats a hanzi and is not one.
  type("好".repeat(task.minHanzi - 1) + "々々々");
  expect(checks()[1]).toContain("not yet");
});

test("the screen does not split a word that is no verb", async () => {
  const task = of("noun");
  await at(3, `?tasks=${task.id}`);
  type(Array.from(task.word).join("了"));
  expect(checks()[0]).toBe(`○ Uses ${task.word}: not yet`);
  type(task.word);
  expect(checks()[0]).toBe(`✓ Uses ${task.word}: done`);
});

test("the tasks are picked at random", () => {
  const random = vi.spyOn(Math, "random").mockReturnValue(0);
  const one = pickTasks(3).map((task) => task.id);
  random.mockReturnValue(0.99);
  const other = pickTasks(3).map((task) => task.id);
  random.mockRestore();
  expect(one).not.toEqual(other);
});

test("every picture of the session is asked for at its start", async () => {
  const asked = vi.spyOn(HTMLImageElement.prototype, "src", "set");
  const tasks = [nth(3, 0), nth(3, 1), nth(3, 2)];
  await at(3, `?tasks=${tasks.map((task) => task.id).join(",")}`);
  await waitFor(() => {
    for (const task of tasks)
      expect(asked).toHaveBeenCalledWith(`/images/${task.image}`);
  });
  asked.mockRestore();
});

test("a new task starts at the top with the focus on the heading", async () => {
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const [one, two] = [nth(3, 0), nth(3, 1)];
  await at(3, `?tasks=${one.id},${two.id}`);
  type("我好");
  click("Compare with a model sentence");
  click("Next");
  expect(scroll).toHaveBeenCalledWith(0, 0);
  expect(
    screen.getByRole("heading", { level: 1, name: "Sentence practice" }),
  ).toHaveFocus();
  scroll.mockRestore();
});

test("the session adds nothing to the history", async () => {
  const task = first(3);
  await at(3, `?tasks=${task.id}`);
  const length = history.length;
  type("我好");
  click("Compare with a model sentence");
  click("Finish");
  click("Practise again");
  await screen.findByRole("textbox");
  expect(history.length).toBe(length);
});

test("the second tap of a double tap on Back stays", async () => {
  await at(3);
  fireEvent.click(button("Back to Writing"), { detail: 2 });
  await act(() => Promise.resolve());
  expect(window.location.pathname).toBe("/writing/sentences");
});

test("a level without tasks has no card and no screen", async () => {
  expect(tasksOf(4)).toHaveLength(0);
  await open(4, "/writing/sentences", 5);
  expect(
    await screen.findByRole("heading", { name: "Quick handwriting" }),
  ).toBeVisible();
  expect(window.location.pathname).toBe("/writing");
  expect(screen.queryByRole("link", { name: /^Sentences/ })).toBeNull();
});

test("comparing shows both sentences, and editing goes back", async () => {
  const task = first(3);
  await at(3, `?tasks=${task.id}`);
  expect(compare()).toHaveAttribute("aria-disabled", "true");
  expect(screen.queryByText("Write a sentence first")).toBeNull();
  type("   ");
  click("Compare with a model sentence");
  expect(box()).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Write a sentence first",
  );
  // Too short and without the word: the model is shown all the same.
  type("我好");
  click("Compare with a model sentence");
  expect(screen.getByText("我好")).toBeVisible();
  expect(screen.getByText(task.modelSentence.hanzi)).toBeVisible();
  expect(screen.getByText(task.modelSentence.pinyin)).toBeVisible();
  expect(screen.getByText(task.modelSentence.english)).toBeVisible();
  expect(screen.getByText(/does not check your grammar yet/)).toBeVisible();
  expect(screen.getByRole("heading", { name: "Your sentence" })).toHaveFocus();
  expect(screen.queryByRole("list", { name: "Checks" })).toBeNull();
  // As a browser leaves the caret of a box it has just made.
  const select = vi.spyOn(HTMLTextAreaElement.prototype, "setSelectionRange");
  click("Edit my sentence");
  expect(box()).toHaveValue("我好");
  expect(screen.getByRole("list", { name: "Checks" })).toBeVisible();
  expect(box()).toHaveFocus();
  expect(select).toHaveBeenCalledWith(2, 2);
  select.mockRestore();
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

test.each(["-1", "1.5", "3", "99", "x"])(
  "a place the session does not have, %s, is its start",
  async (place) => {
    const [one, two] = [nth(3, 0), nth(3, 1)];
    await at(3, `?tasks=${one.id},${two.id}&at=${place}`);
    expect(screen.getByText("1 / 2")).toBeVisible();
  },
);

test("the address cannot make a session longer or repeat a task", async () => {
  const ids = tasksOf(3)
    .slice(0, 6)
    .map((task) => task.id);
  await at(3, `?tasks=${[nth(3, 0).id, ...ids].join(",")}`);
  expect(screen.getByText("1 / 5")).toBeVisible();
});

test("a task named twice is in the session once", async () => {
  const task = first(3);
  await at(3, `?tasks=${task.id},${task.id}`);
  expect(screen.getByText("1 / 1")).toBeVisible();
});

test("only the session's tasks count as written", async () => {
  const [one, two] = [nth(3, 0), nth(3, 1)];
  await open(
    3,
    `/writing/sentences?tasks=${one.id}&at=1&wrote=${one.id},${one.id},${two.id},x`,
  );
  expect(await screen.findByText("You wrote 1 sentence.")).toBeVisible();
});

test("the second tap of a double tap on Finish stays on the end", async () => {
  const task = first(3);
  await open(3, `/writing/sentences?tasks=${task.id}&at=1`);
  await screen.findByText("You wrote 0 sentences.");
  fireEvent.click(button("Practise again"), { detail: 2 });
  // The header's Back has the same name and comes first.
  const [, back] = screen.getAllByRole("button", { name: "Back to Writing" });
  fireEvent.click(back ?? document.body, { detail: 2 });
  await act(() => Promise.resolve());
  expect(param("at")).toBe("1");
  expect(window.location.pathname).toBe("/writing/sentences");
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

test("a finger's second tap on Back stays", async () => {
  await at(3);
  // The tap that led here.
  fingerTap(document.body, 10_000);
  fingerTap(button("Back to Writing"), 10_150);
  await act(() => Promise.resolve());
  expect(window.location.pathname).toBe("/writing/sentences");
});
