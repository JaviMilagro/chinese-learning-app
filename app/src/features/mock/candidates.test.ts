// What a typed syllable offers (docs/test-me.md §3.2).

import { expect, test } from "vitest";
import hsk2 from "../../../../data/content/characters/hsk2.json";
import hsk3 from "../../../../data/content/characters/hsk3.json";
import data from "../../../../data/hsk/2025/characters.json";
import type { MockForm } from "../../lib/content-types";
import { candidatesFor } from "./candidates";

const papers = Object.values(
  import.meta.glob<MockForm>("../../../../data/drafts/exams/*.json", {
    eager: true,
    import: "default",
  }),
);
const taught = new Map([...hsk2, ...hsk3].map((one) => [one.char, one.pinyin]));
const readings = (char: string) => {
  const one = data.find((entry) => entry.char === char);
  const printed = one?.readings.map((reading) => reading.pinyin) ?? [];
  return [...printed, taught.get(char) ?? ""].filter(Boolean);
};

test("every character to be written by hand is offered for its pinyin", () => {
  const hand = data.filter(
    (one) => one.handwriteLevel !== null && one.handwriteLevel <= 3,
  );
  expect(hand.length).toBeGreaterThan(200);
  const lost = hand.filter((one) => {
    const printed = readings(one.char);
    return (
      printed.length === 0 ||
      printed.some((pinyin) =>
        pinyin.split("/").some((p) => !candidatesFor(p).includes(one.char)),
      )
    );
  });
  expect(lost.map((one) => one.char)).toEqual([]);
});

test("every written item of every paper can be answered", () => {
  const items = papers
    .flatMap((paper) => paper.items)
    .filter((item) => item.type === "write_char_pinyin");
  expect(items.length).toBeGreaterThan(20);
  const lost = items.filter(
    (item) =>
      !candidatesFor(item.prompt.gapPinyin ?? "").includes(
        item.answer.targetChar ?? "",
      ),
  );
  expect(lost.map((item) => item.itemId)).toEqual([]);
});

test("every character of HSK 1 to 3 is offered for something, and no other", () => {
  // Every stretch of letters an example word is said with, and each printed
  // reading.
  const typed = new Set<string>(taught.values());
  for (const one of data) {
    for (const { pinyin } of one.readings) typed.add(pinyin);
    for (const { pinyin } of one.examples)
      for (let from = 0; from < pinyin.length; from++)
        for (let to = from + 1; to <= from + 6; to++)
          typed.add(pinyin.slice(from, to));
  }
  const offered = new Set([...typed].flatMap((one) => candidatesFor(one)));
  expect(
    data.filter((one) => offered.has(one.char) !== one.level <= 3),
  ).toEqual([]);
});

test("the lower level comes first", () => {
  const level = (char: string) =>
    data.find((one) => one.char === char)?.level ?? 0;
  const levels = candidatesFor("shi").map(level);
  expect(new Set(levels).size).toBeGreaterThan(1);
  expect(levels).toEqual([...levels].sort((a, b) => a - b));
});

// Readings cut from example words.
test.each([
  ["zen", "怎"],
  ["se", "色"],
  ["le", "乐"],
  ["yue", "乐"],
  ["guan", "馆"],
  ["gao", "糕"],
])("%s offers %s, which has no printed reading", (typed, char) => {
  expect(candidatesFor(typed)).toContain(char);
});

test.each([
  ["s", "色"],
  ["uan", "馆"],
  ["ao", "糕"],
])("%s does not offer %s, a cut in the wrong place", (typed, char) => {
  expect(candidatesFor(typed)).not.toContain(char);
});

test.each(["nü", "nǚ", "NÜ", "nv3", "ｎǚ", " nǚ。"])(
  "ü is typed any way: %s",
  (typed) => {
    expect(candidatesFor(typed)).toContain("女");
  },
);

test.each([
  ["lü", "绿"],
  ["lǜ", "绿"],
  ["ｘｕｅ", "学"],
  ["xue.", "学"],
  ["shei", "谁"],
  ["shui2", "谁"],
])("%s offers %s", (typed, char) => {
  expect(candidatesFor(typed)).toContain(char);
});

test.each(["", " ", "。", "qqq"])("%j offers nothing", (typed) => {
  expect(candidatesFor(typed)).toEqual([]);
});
