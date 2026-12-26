// The Chinese and the pinyin that name a missed question on the results
// (docs/test-me.md §5.4).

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
  if (targetChar) return { word: targetChar, pinyin: "" };
  if (item.answer.correctOrder)
    return { word: item.answer.correctOrder.join(""), pinyin: "" };
  const right = item.options.find((o) => o.key === item.answer.correctKey);
  return { word: right?.word ?? "", pinyin: right?.pinyin ?? "" };
}
