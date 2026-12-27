import { progress } from "./progress";
import { wordsOfLevel } from "./words";
import { expect, test, vi } from "vitest";
import { charactersByLevel } from "./characters";
import {
  hasSpeakingTest,
  mockName,
  byId,
  canSwitchTo,
  find,
  levels,
  levelState,
  passes,
  next,
  prev,
  rangeLabel,
  selectable,
} from "./levels";

const account =
  Object.values(
    import.meta.glob<string>("../../../docs/account.md", {
      query: "?raw",
      import: "default",
      eager: true,
    }),
  )[0] ?? "";
const ids = [1, 2, 3, 4, 5, 6, 7];
const label = (id: number) => (id === 7 ? "7–9" : String(id));

// docs/code-standards.md §1, `levels`.
test("there are seven levels, with the data's labels and word counts", () => {
  expect(levels.map((l) => [l.id, l.label, l.cumulativeWords])).toEqual([
    [1, "HSK 1", 300],
    [2, "HSK 2", 497],
    [3, "HSK 3", 993],
    [4, "HSK 4", 1989],
    [5, "HSK 5", 3577],
    [6, "HSK 6", 5365],
    [7, "HSK 7–9", 10940],
  ]);
});

// docs/vocabulary.md §5.1: a level has one number of words, the one that
// progress is counted over.
test("a level's words are those progress counts", async () => {
  for (const id of [1, 2, 3]) {
    const cards = await Promise.all(
      Array.from({ length: id }, (_, i) => wordsOfLevel(i + 1)),
    );
    expect(progress(cards.flat(), []).total).toBe(byId(id).cumulativeWords);
  }
});

// docs/writing.md: HSK 1 and 2 share one list of 100. The count comes from
// levels.json and must match the list the app practises.
test("handwriting characters are those of the level's list", () => {
  expect(levels.map((l) => l.handwritingCharacters)).toEqual([
    100, 100, 150, 150, 150, 150, 500,
  ]);
  for (const { id, handwritingCharacters } of levels)
    expect(charactersByLevel(id)).toHaveLength(handwritingCharacters);
});

// docs/test-me.md §2.1 and §2.2: the totals of the blueprint tables.
test("each exam's items and minutes are those of the blueprint", () => {
  const totals = (sections: { items: number; minutes: number }[] | null) =>
    sections && [
      sections.reduce((sum, s) => sum + s.items, 0),
      sections.reduce((sum, s) => sum + s.minutes, 0),
    ];
  expect(levels.map((l) => totals(l.exam.sections))).toEqual([
    [40, 32],
    [60, 52],
    [70, 73],
    [70, 75],
    [72, 100],
    [82, 115],
    [91, 200],
  ]);
  expect(levels.map((l) => totals(l.exam.miniSections))).toEqual([
    [12, 10],
    [17, 15],
    [20, 20],
    [19, 21],
    [20, 28],
    [22, 32],
    null,
  ]);
});

// docs/code-standards.md §1, `levels`.
test("a section's items are those of its parts", () => {
  expect(byId(1).exam.sections[0]).toMatchObject({ id: "L", items: 20 });
});

// docs/code-standards.md §1, `levels`.
test("the pass ratio is derived, and null without a pass line", () => {
  expect(levels.map((l) => l.exam.passRatio)).toEqual([
    0.6,
    0.6,
    0.6,
    0.6,
    0.6,
    0.6,
    null,
  ]);
});

// docs/test-me-speaking.md §3.1: no HSK Speaking below level 3.
test("speaking is null at HSK 1 and 2", () => {
  expect(
    levels.filter((l) => l.exam.speaking === null).map((l) => l.id),
  ).toEqual([1, 2]);
});

// docs/talk-to-me.md §3.
test("the recommended English help follows the level", () => {
  expect(levels.map((l) => l.recommendedHelp)).toEqual([
    "guided",
    "guided",
    "stuck",
    "stuck",
    "none",
    "none",
    "none",
  ]);
});

// docs/account.md §6: the words and their short meanings are the table's, and
// each word is in the list of its level with that pinyin.
const lists = import.meta.glob<{ word: string; pinyin: string }[]>(
  "../../../data/hsk/2025/hsk*.json",
  { eager: true, import: "default" },
);
test.each(ids)("the sample words of level %i", (id) => {
  const row =
    account.split("\n").find((l) => l.startsWith(`| **HSK ${label(id)}**`)) ??
    "";
  const table = [...row.matchAll(/`([^`]+)` \(`([^`]+)`, ([^)]+)\)/g)].map(
    ([, word, pinyin, meaning]) => ({ word, pinyin, meanings: [meaning] }),
  );
  expect(table).toHaveLength(3);
  expect(byId(id).sampleWords).toEqual(table);

  const name = id === 7 ? "7-9" : String(id);
  const list = lists[`../../../data/hsk/2025/hsk${name}.json`] ?? [];
  const known = new Set(list.map((w) => `${w.word} ${w.pinyin}`));
  for (const { word, pinyin } of table)
    expect(known).toContain(`${String(word)} ${String(pinyin)}`);
});

// docs/code-standards.md §1, `levels`: a level missing a list is an error.
test("a level without an exam format stops the app", async () => {
  vi.resetModules();
  vi.doMock("../../../data/content/exam-formats.json", () => ({
    default: { levels: [] },
  }));
  await expect(import("./levels")).rejects.toThrow("Nothing for HSK level 1");
  vi.doUnmock("../../../data/content/exam-formats.json");
});

// docs/code-standards.md §1, `levels`: no fallback to another level.
test("an unknown level is an error, or nothing when optional", () => {
  expect(() => byId(0)).toThrow("Unknown HSK level: 0");
  expect(() => byId(8)).toThrow("Unknown HSK level: 8");
  expect(find(8)).toBeNull();
});

// docs/code-standards.md §1, `levels`.
test("neighbours stop at both ends", () => {
  expect(prev(1)).toBeNull();
  expect(next(7)).toBeNull();
  expect(prev(3)?.id).toBe(2);
  expect(next(3)?.id).toBe(4);
});

// docs/architecture.md, Level rules 1 and 5; docs/contracts/app.md, Levels.
test.each([
  [null, []],
  [1, [1]],
  [2, [1, 2]],
  [3, [1, 2, 3]],
  // Unlocked, but with no content yet.
  [5, [1, 2, 3]],
])("with level %s unlocked, %j can be picked", (highest, expected) => {
  expect(
    selectable({ highestUnlockedLevel: highest }).map((l) => l.id),
  ).toEqual(expected);
});

// docs/account.md §4: down and back up freely, never above the unlocked level.
test.each([
  [1, true],
  [2, false],
  [3, true],
  [4, false],
  [0, false],
])("from level 2 with 3 unlocked, a switch to %i is %s", (target, allowed) => {
  expect(canSwitchTo(target, { hskLevel: 2, highestUnlocked: 3 })).toBe(
    allowed,
  );
});

test("nothing can be picked before a level is unlocked", () => {
  expect(canSwitchTo(1, { hskLevel: null, highestUnlocked: null })).toBe(false);
});

// docs/contracts/app.md, Levels: above the content, coming later whether or not
// it is unlocked.
test.each([
  [1, 1, "selectable"],
  [2, 1, "locked"],
  [3, 3, "selectable"],
  [4, 3, "coming_later"],
  [4, 4, "coming_later"],
  [7, 1, "coming_later"],
])("level %i with %i unlocked is %s", (id, highest, state) => {
  expect(levelState(id, highest)).toBe(state);
});

// docs/test-me.md §7.
test.each([
  [1, 119, false],
  [1, 120, true],
  [3, 179, false],
  [3, 180, true],
  [7, 500, null],
])("HSK %i with %i points passes: %s", (id, total, result) => {
  expect(passes(byId(id).exam, total)).toBe(result);
});

test("a range is named from the first level", () => {
  expect([1, 3, 7].map(rangeLabel)).toEqual(["HSK 1", "HSK 1–3", "HSK 1–9"]);
});

test("HSK 1 and 2 have no speaking test", () => {
  expect([1, 2, 3].map(hasSpeakingTest)).toEqual([false, false, true]);
});

test("a mock is named by its level and length", () => {
  expect(mockName(2, "full")).toBe("HSK 2 full mock");
});
