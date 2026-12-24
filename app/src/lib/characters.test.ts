import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { characters, charactersByLevel, countHanzi } from "./characters";

const strokesOf = (char: string) => {
  const file = `${import.meta.dirname}/../../../data/strokes/${char}.json`;
  return (JSON.parse(readFileSync(file, "utf8")) as { strokes: unknown[] })
    .strokes.length;
};

// docs/writing.md: the handwriting list is 100 characters shared by HSK 1–2,
// 150 more at each of HSK 3–6 and 500 at HSK 7–9.
test.each([
  [0, 0],
  [1, 100],
  [2, 100],
  [3, 150],
  [4, 150],
  [5, 150],
  [6, 150],
  [7, 500],
])("level %i has %i characters", (level, size) => {
  expect(charactersByLevel(level)).toHaveLength(size);
});

test("HSK 1 and 2 share their list", () => {
  expect(charactersByLevel(1)).toEqual(charactersByLevel(2));
});

test("every stroke count matches the stroke file", () => {
  const wrong = characters.filter((c) => strokesOf(c.char) !== c.strokeCount);
  expect(wrong).toEqual([]);
});

// docs/code-standards.md §1, characters.
test("countHanzi ignores punctuation, Latin and spaces", () => {
  expect(countHanzi("我喜欢 HSK，很好！ 123。")).toBe(5);
  expect(countHanzi("")).toBe(0);
  expect(countHanzi("abc ?")).toBe(0);
});

test("countHanzi counts a CJK Extension A character", () => {
  expect(countHanzi("\u3400\u4dbf\u9fff")).toBe(3);
});
