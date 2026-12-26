// The Chinese and the pinyin that name a missed question on the results
// (docs/test-me.md §4.2).

import type { TestItem } from "../../lib/content-types";

// A word card's id is "word|pinyin", with "@N" for a later sense.
const cardOf = (id: string) => {
  const [word = "", pinyin = ""] = id.split("@")[0]?.split("|") ?? [];
  return { word, pinyin };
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
