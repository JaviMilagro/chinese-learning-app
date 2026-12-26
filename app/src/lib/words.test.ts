import { expect, test, vi } from "vitest";
import levels from "../../../data/hsk/2025/levels.json";
import { CONTENT_MAX_LEVEL } from "./config";
import {
  findWord,
  previewWords,
  synonymGroups,
  wordsOfLevel,
  type Card,
  type PreviewWord,
} from "./words";

// docs/code-standards.md §1, words.
test.each([1, 2, CONTENT_MAX_LEVEL])(
  "the cards of HSK %i are that level's",
  async (level) => {
    const cards = await wordsOfLevel(level);
    expect(cards.length).toBeGreaterThan(0);
    expect(new Set(cards.map((card) => card.level))).toEqual(new Set([level]));
  },
);

// docs/contracts/app.md, Levels: above the content, nothing has cards.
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

// docs/contracts/content.md, Serving: a level without content is previewed from
// the syllabus list, which has its own number of entries.
test.each(levels.filter(({ level }) => level > 3))(
  "the preview list of HSK $level",
  async ({ level, entries }) => {
    const words = await previewWords(level);
    expect(words).toHaveLength(entries);
    expect(new Set(words.map((word) => word.level))).toEqual(new Set([level]));
    expect(words[0]?.meanings.length).toBeGreaterThan(0);
  },
);

// A level with content needs no second list: it is previewed from its cards.
test.each([1, 2, 3])("the preview of HSK %i is its cards", async (level) => {
  const [preview, cards] = await Promise.all([
    previewWords(level),
    wordsOfLevel(level),
  ]);
  expect(preview).toEqual(cards.toSorted((a, b) => a.rank - b.rank));
});

test("there is no preview list above the top level", async () => {
  await expect(previewWords(8)).rejects.toThrow("HSK level 8");
});

// docs/contracts/content.md: synonyms.json holds word ids.
test("every synonym is a word with a card", async () => {
  const lists = await Promise.all([1, 2, 3].map(wordsOfLevel));
  const ids = new Set(lists.flat().map((card) => card.id));
  const groups = await synonymGroups();
  expect(groups.length).toBeGreaterThan(0);
  expect(groups.flat().filter((id) => !ids.has(id))).toEqual([]);
});

// A module read afresh, with what it imports replaced.
const fresh = () => {
  vi.resetModules();
  return import("./words");
};

// Refused by the rule, even with the file there.
test("the content's top level decides which levels have cards", async () => {
  vi.doMock("./config", () => ({ CONTENT_MAX_LEVEL: 2 }));
  const words = await fresh();
  await expect(words.wordsOfLevel(3)).rejects.toThrow("HSK level 3");
  vi.doUnmock("./config");
});

// docs/contracts/content.md, Serving: bundled by level, loaded when asked for.
test("no list is loaded before it is asked for", async () => {
  const loaded: string[] = [];
  const stub = (name: string) => () => {
    loaded.push(name);
    return { default: [] };
  };
  vi.doMock("../../../data/content/words/hsk2.json", stub("cards"));
  vi.doMock("../../../data/hsk/2025/hsk4.json", stub("syllabus"));
  const words = await fresh();
  expect(loaded).toEqual([]);
  await words.wordsOfLevel(2);
  expect(loaded).toEqual(["cards"]);
  await words.previewWords(4);
  expect(loaded).toEqual(["cards", "syllabus"]);
});

// Checked by `tsc`, not run: what one caller changed, every caller would see.
/* eslint-disable @typescript-eslint/no-unsafe-call -- calling what the type does not have is the point */
export function cannotChange(card: Card, word: PreviewWord) {
  // @ts-expect-error -- readonly all the way down
  card.meanings.sort();
  // @ts-expect-error -- readonly all the way down
  card.rank = 0;
  // @ts-expect-error -- readonly all the way down
  card.example.before = "";
  // @ts-expect-error -- readonly all the way down
  word.meanings.push("");
}
/* eslint-enable @typescript-eslint/no-unsafe-call -- only for the lines above */
