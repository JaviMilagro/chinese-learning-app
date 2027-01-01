// The Chinese and the pinyin that name a missed question on the results
// (docs/test-me.md §4.2).

import type { MockStimulus, TestItem } from "./content-types";
import { wordKey } from "./words";

// A word card's id is "word|pinyin", with "@N" for a later sense.
const cardOf = (id: string) => {
  const parts = wordKey(id).split("|");
  return { word: String(parts[0]), pinyin: parts[1] ?? "" };
};

// The Chinese and the pinyin that name a question.
export function headwordOf(item: TestItem): { word: string; pinyin: string } {
  const { vocabWordId, targetChar } = item.review;
  if (vocabWordId) return cardOf(vocabWordId);
  // A character drawn is read as the gap it went in.
  if (targetChar)
    return { word: targetChar, pinyin: item.prompt.gapPinyin ?? "" };
  const { correctOrder } = item.answer;
  if (correctOrder) {
    // The tiles carry each word's pinyin, in the order they are offered.
    const said = correctOrder.map(
      (word) => item.prompt.tiles?.find((tile) => tile.hanzi === word)?.pinyin,
    );
    return { word: correctOrder.join(""), pinyin: said.join(" ") };
  }
  const right = item.options.find((o) => o.key === item.answer.correctKey);
  return { word: right?.word ?? "", pinyin: right?.pinyin ?? "" };
}

// The explanation under a question's word and pinyin, which many begin by
// saying again: "机场 (jīchǎng): airport."
export function underHeadword(
  line: string | null,
  word: string,
  pinyin: string,
) {
  const said = `${word} (${pinyin}): `;
  return line?.startsWith(said) ? line.slice(said.length) : line;
}

// What an entry of a matching part's bank says: its word, or else its sentence,
// with the pinyin, and its picture where it is one.
export function bankSays(entry: NonNullable<MockStimulus["bank"]>[number]) {
  const tokens = entry.tokensWithPinyin ?? [];
  return {
    word: entry.word ?? tokens.map((token) => token.hanzi).join(""),
    pinyin: tokens.flatMap((token) => token.pinyin ?? []).join(" "),
    image: entry.image,
    alt: entry.alt,
  };
}
