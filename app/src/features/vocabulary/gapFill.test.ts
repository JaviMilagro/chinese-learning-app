import { expect, test } from "vitest";
import type { ReviewItem } from "../../data/functions";
import { toneless } from "../../lib/pinyin";
import { NEW_STATE } from "../../lib/srs";
import { synonymGroups, wordsOfLevel, type Card } from "../../lib/words";
import { gapPinyin, makeBanks } from "./gapFill";

const cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
const groups = await synonymGroups();
const card = (id: string) => {
  const found = cards.find((c) => c.id === id);
  if (!found) throw new Error(id);
  return found;
};

const letters = (text: string) =>
  toneless(text.toLowerCase()).replace(/[^a-zü]/g, "");

// HSK 1 and 2 are the levels whose gapped sentence shows pinyin.
test("every HSK 1 and 2 card's sentence loses exactly its word", () => {
  const wrong = cards
    .filter((c) => c.level <= 2)
    .filter((c) => {
      const { before, after } = gapPinyin(c);
      const whole = letters(c.example.pinyin);
      const [start, end] = [letters(before), letters(after)];
      const taken = whole.slice(start.length, whole.length - end.length);
      // 谁 is listed with both its readings.
      return !c.pinyin.split("/").map(letters).includes(taken);
    });
  expect(wrong.map((c) => c.id)).toEqual([]);
});

test.each([
  // A syllable that is also inside another word of the sentence.
  ["十|shí", "Wǒmen zuòle", "ge xiǎoshí de fēijī."],
  // A tone that changes in the sentence.
  ["一|yī", "Tā", "gè rén zhù."],
  // The word at each end.
  ["谁|shéi/shuí", "", "shì nǐ de lǎoshī?"],
])("the gap of %s", (id, before, after) => {
  expect(gapPinyin(card(id))).toEqual({ before, after });
});

const made = (pinyin: string, before: string, word: string): Card => ({
  ...card("谁|shéi/shuí"),
  word,
  example: { before, after: "。", pinyin, english: "" },
});

test("erhua is one syllable for two hanzi, and er is one for one", () => {
  expect(gapPinyin(made("Nǐ qù nǎr wánr?", "你去哪儿", "玩儿")).before).toBe(
    "Nǐ qù nǎr",
  );
  expect(gapPinyin(made("Wǒ de érzi.", "我的", "儿子")).before).toBe("Wǒ de");
});

test("pinyin that does not fit its sentence is refused", () => {
  expect(() => gapPinyin(made("Wǒ.", "我的", "书"))).toThrow("书");
});

const level1 = cards.filter((c) => c.level === 1);
const studied = (c: Card, at: string): ReviewItem => ({
  ...NEW_STATE,
  kind: "word",
  itemKey: c.id,
  level: c.level,
  source: "level",
  savedAt: null,
  savedAtLevel: null,
  snapshot: null,
  startedAt: at,
});

test("words go five to a bank of six, spares never asked", () => {
  const words = level1.slice(0, 7);
  const banks = makeBanks(words, 1, cards, [], []);
  expect(banks.map((b) => b.words)).toEqual([
    words.slice(0, 5),
    words.slice(5),
  ]);
  for (const { words: asked, options } of banks) {
    expect(new Set(options.map((c) => c.word)).size).toBe(6);
    expect(options).toEqual(expect.arrayContaining([...asked]));
    expect(options.every((c) => c.level === 1)).toBe(true);
  }
});

test("the spares are the words studied most recently", () => {
  const [word, older, newer, ...rest] = level1;
  const items = [older, newer, ...rest.slice(0, 4)].map((c, i) =>
    studied(c as Card, `2026-03-0${String(i === 1 ? 9 : i + 1)}T00:00:00Z`),
  );
  const [bank] = makeBanks([word as Card], 1, cards, items, []);
  expect(bank?.options).toContain(newer);
  expect(bank?.options).not.toContain(older);
});

test("no bank holds a word and its synonym, or a word twice", () => {
  const [a, b] = (groups.find((g) => g.length > 1) ?? []).map(card);
  const two = [card("站|zhàn"), card("站|zhàn@3")];
  for (const pair of [[a as Card, b as Card], two]) {
    const banks = makeBanks(pair, 3, cards, [], groups);
    expect(banks.map((bank) => bank.words)).toEqual(pair.map((c) => [c]));
  }
  // Nor as spares, over every HSK 1 word.
  for (const bank of makeBanks(level1, 1, cards, [], groups)) {
    for (const x of bank.options)
      for (const y of bank.options)
        expect(
          x !== y && groups.some((g) => g.includes(x.id) && g.includes(y.id)),
        ).toBe(false);
  }
});

test("a word asked twice is in one bank once", () => {
  const word = level1[0] as Card;
  expect(makeBanks([word, word], 1, cards, [], [])[0]?.words).toEqual([word]);
});
