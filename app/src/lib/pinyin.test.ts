import { describe, expect, test, vi } from "vitest";
import words1 from "../../../data/hsk/2025/hsk1.json";
import words2 from "../../../data/hsk/2025/hsk2.json";
import words3 from "../../../data/hsk/2025/hsk3.json";
import words4 from "../../../data/hsk/2025/hsk4.json";
import words5 from "../../../data/hsk/2025/hsk5.json";
import words6 from "../../../data/hsk/2025/hsk6.json";
import words7 from "../../../data/hsk/2025/hsk7-9.json";
import cards1 from "../../../data/content/words/hsk1.json";
import { matches, searchKey, toneless } from "./pinyin";

const all = [words1, words2, words3, words4, words5, words6, words7].flat();
// The doc's example, which is not in the 2025 lists.
const yilu = {
  word: "一路平安",
  pinyin: "yílù-píng'ān",
  meanings: ["to have a pleasant journey"],
};
const word = (hanzi: string) => {
  if (hanzi === yilu.word) return yilu;
  const found = all.find((w) => w.word === hanzi);
  if (!found) throw new Error(`${hanzi} is not in data/hsk/2025`);
  return found;
};

// docs/code-standards.md §1, pinyin.
describe("matches, on the words of data/hsk/2025", () => {
  test.each([
    ["旅游", ["lvyou", "luyou", "lüyou", "lǚyóu", "LVYOU", "旅", "trip"]],
    ["女", ["nv", "nu", "nǚ", "NÜ", "female", "Woman"]],
    ["选择", ["xuan ze", "xuanze", "xuǎnzé", "to select"]],
    ["一路平安", ["yilupingan", "yi lu", "ping'an", "Ping An"]],
  ])("%s is found by each query", (hanzi, queries) => {
    for (const query of queries)
      expect(matches(query, word(hanzi)), query).toBe(true);
  });

  test("a query written with combining marks is read the same", () => {
    expect(matches("lǚyóu".normalize("NFD"), word("旅游"))).toBe(true);
  });

  test.each(["lvyu", "汉", "xyz"])("%j does not find 旅游", (query) => {
    expect(matches(query, word("旅游"))).toBe(false);
  });

  test.each([
    "  ",
    ".",
    ",",
    "(",
    "?",
    "-",
    "'",
    "’",
    "。",
    "[]",
    "❤️",
    "☺️",
    "\u0301",
  ])("%j counts as empty and finds every word", (query) => {
    expect(matches(query, word("女"))).toBe(true);
  });

  // The data writes these pinyin and meanings with their own apostrophes.
  test.each([
    ["然而", ["raner", "ran er", "ran’er", "ran'er"]],
    ["旅游", ["ｌｖｙｏｕ", "旅 游", "旅\u3000游"]],
  ])("%s is found by what a phone keyboard types: %j", (hanzi, queries) => {
    for (const query of queries)
      expect(matches(query, word(hanzi)), query).toBe(true);
  });

  test.each(["one's", "one’s"])("%j reads either apostrophe", (query) => {
    for (const meaning of ["on one's own", "on one’s own"])
      expect(matches(query, { ...yilu, meanings: [meaning] })).toBe(true);
  });

  test("digits search the English meanings", () => {
    const dated = { ...yilu, meanings: ["the 1950s"] };
    expect(matches("1950", dated)).toBe(true);
    expect(matches("１９５０", dated)).toBe(true);
    expect(matches("2", dated)).toBe(false);
  });

  test("a word is folded once, however often it is searched", () => {
    const fresh = { ...yilu };
    matches("journey", fresh);
    const folded = vi.spyOn(String.prototype, "normalize");
    matches("zzz", fresh);
    const forTheQuery = folded.mock.calls.length;
    folded.mockClear();
    matches("zzz", { ...yilu });
    expect(folded.mock.calls.length).toBeGreaterThan(forTheQuery);
    folded.mockRestore();
  });

  test("the short English of a card is searched too", () => {
    const thanks = cards1.find((card) => card.word === "谢谢");
    if (!thanks) throw new Error("谢谢 has no card");
    expect(matches("thank you", thanks)).toBe(true);
    expect(matches("thank you", { ...thanks, gloss: undefined })).toBe(false);
  });

  test.each([
    ["朋友", ["朋友。", "“朋友”？", "朋 友！", "friend!", "(friend)"]],
    ["旅游", ["lv3you2", "lu3you", "LV3 YOU2", "ｌｖ３ｙｏｕ２", "trip."]],
    ["女", ["nv3", "nü3", "nǚ!"]],
    ["朋友", ["peng2you", "peng2you5", "peng2you0", "peng2 you3."]],
  ])("%s is found with punctuation or tone numbers: %j", (hanzi, queries) => {
    for (const query of queries)
      expect(matches(query, word(hanzi)), query).toBe(true);
  });

  test.each(["peng6you", "peng23you", "2peng"])(
    "%j is not read as tone numbers",
    (query) => {
      expect(matches(query, word("朋友"))).toBe(false);
    },
  );

  test("an apostrophe or hyphen in front is part of the query", () => {
    for (const query of ["'s", "’s", "-ing", " -er"]) {
      const written = query.trim().replace("’", "'");
      const suffix = { ...word("女"), meanings: [`ends in ${written}`] };
      expect(matches(query, suffix), query).toBe(true);
      // 是 shì would be found by the bare letters.
      expect(matches(query, word("是")), query).toBe(false);
    }
  });

  test("a tone number after a space is read too", () => {
    expect(matches("peng 2", word("朋友"))).toBe(true);
  });

  test("a long run of punctuation inside a query is quick", () => {
    const query = `a${"!".repeat(3000)}a`;
    const before = performance.now();
    for (const each of words1) matches(query, each);
    expect(performance.now() - before).toBeLessThan(2000);
  });

  test("notes in square brackets are not searched", () => {
    const noted = { ...word("女"), meanings: ["skin [pi2] of fruit"] };
    expect(matches("pi2", noted)).toBe(false);
    expect(matches("of fruit", noted)).toBe(true);
  });
});

test("toneless drops tones and keeps ü", () => {
  expect(toneless("lǚyóu")).toBe("lüyou");
  expect(toneless("ā á ǎ à ń")).toBe("a a a a n");
});

test("searchKey gives ü as v and as u", () => {
  expect(searchKey({ pinyin: "Lǚyóu" })).toEqual(["lvyou", "luyou"]);
  expect(searchKey({ pinyin: "yílù-píng'ān" })).toEqual(["yilupingan"]);
});
