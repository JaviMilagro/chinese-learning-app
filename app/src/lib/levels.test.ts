import { expect, test } from "vitest";
import {
  byId,
  canSwitchTo,
  find,
  levels,
  next,
  prev,
  selectable,
} from "./levels";

const ids = [1, 2, 3, 4, 5, 6, 7];

test("there are seven levels, with the data's labels and word counts", () => {
  expect(levels.map((l) => [l.id, l.label, l.cumulativeWords])).toEqual([
    [1, "HSK 1", 300],
    [2, "HSK 2", 504],
    [3, "HSK 3", 1011],
    [4, "HSK 4", 2030],
    [5, "HSK 5", 3668],
    [6, "HSK 6", 5483],
    [7, "HSK 7–9", 11105],
  ]);
});

// docs/writing.md: HSK 1 and 2 share one list of 100.
test("handwriting characters are counted from the data", () => {
  expect(levels.map((l) => l.handwritingCharacters)).toEqual([
    100, 100, 150, 150, 150, 150, 500,
  ]);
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

test("a section's items are those of its parts", () => {
  expect(byId(1).exam.sections[0]).toMatchObject({ id: "L", items: 20 });
});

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

// docs/account.md §6: verified against the word lists.
const lists = import.meta.glob<{ word: string; pinyin: string }[]>(
  "../../../data/hsk/2025/hsk*.json",
  { eager: true, import: "default" },
);
test.each(ids)("each sample word of level %i is in its word list", (id) => {
  const name = id === 7 ? "7-9" : String(id);
  const list = lists[`../../../data/hsk/2025/hsk${name}.json`] ?? [];
  const known = new Set(list.map((w) => `${w.word} ${w.pinyin}`));
  const { sampleWords } = byId(id);
  expect(sampleWords).toHaveLength(3);
  for (const { word, pinyin } of sampleWords)
    expect(known).toContain(`${word} ${pinyin}`);
});

test("an unknown level is an error, or nothing when optional", () => {
  expect(() => byId(0)).toThrow("Unknown HSK level: 0");
  expect(() => byId(8)).toThrow("Unknown HSK level: 8");
  expect(find(8)).toBeNull();
});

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
