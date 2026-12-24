import { expect, test } from "vitest";
import { CONTENT_MAX_LEVEL } from "./config";
import { findWord, previewWords, wordsOfLevel } from "./words";

// docs/code-standards.md §1, words.
test.each([1, 2, CONTENT_MAX_LEVEL])(
  "the cards of HSK %i are that level's",
  async (level) => {
    const cards = await wordsOfLevel(level);
    expect(cards.length).toBeGreaterThan(0);
    expect(new Set(cards.map((card) => card.level))).toEqual(new Set([level]));
  },
);

test("a level without content has no cards", async () => {
  await expect(wordsOfLevel(CONTENT_MAX_LEVEL + 1)).rejects.toThrow(
    "HSK level 4",
  );
});

test("a later sense is found by its own id", async () => {
  expect(await findWord("站|zhàn@3", 3)).toMatchObject({ sense: 3, level: 3 });
  expect(await findWord("站|zhàn", 3)).toBeNull();
});

// docs/contracts/content.md, Ids: 辣 is saved from Talk and has no card.
test("a saved word with no card is null, not an error", async () => {
  expect(await findWord("辣|là", 4)).toBeNull();
  expect(await findWord("辣|là", 1)).toBeNull();
});

test.each([1, 2, 3, 4, 5, 6, 7])(
  "the preview list of HSK %i",
  async (level) => {
    const words = await previewWords(level);
    expect(words.length).toBeGreaterThan(0);
    expect(new Set(words.map((word) => word.level))).toEqual(new Set([level]));
    expect(words[0]?.meanings.length).toBeGreaterThan(0);
  },
);

test("there is no preview list above the top level", async () => {
  await expect(previewWords(8)).rejects.toThrow("HSK level 8");
});
