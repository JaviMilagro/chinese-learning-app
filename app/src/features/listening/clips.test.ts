// What an answer quotes from a clip: docs/listening.md §8.

import { expect, test } from "vitest";
import { clipById, evidenceOf, type Clip } from "./clips";

const office = clipById("hsk3-dialogue-office") as Clip;
const questionOf = (number: number) => {
  const question = office.questions[number - 1];
  if (!question) throw new Error("no question");
  return question;
};

test("an answer that rests on one line with no mark quotes the line", () => {
  const [line] = office.lines;
  expect(evidenceOf(office, questionOf(1))).toEqual({
    zh: line?.zh,
    pinyin: line?.pinyin,
  });
});

test("an answer that rests on several lines quotes them all", () => {
  const [, second, third] = office.lines;
  expect(evidenceOf(office, questionOf(2))).toEqual({
    zh: `${String(second?.zh)} / ${String(third?.zh)}`,
    pinyin: `${String(second?.pinyin)} / ${String(third?.pinyin)}`,
  });
});

test("a mark in one line quotes the marked words and their pinyin", () => {
  const question = { ...questionOf(2), evidenceLineIds: [2] };
  const [from = 0, to = 0] = question.evidenceRange ?? [];
  expect(evidenceOf(office, question)).toEqual({
    zh: office.lines[1]?.zh.slice(from, to),
    pinyin: question.evidenceQuotePy,
  });
});
