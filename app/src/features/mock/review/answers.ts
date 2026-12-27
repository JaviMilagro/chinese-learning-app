// What a mock's question takes for right, and what the learner's answer says,
// in words or as a picture (docs/test-me.md §3.2).

import type { MockStimulus, TestItem } from "../../../lib/content-types";
import { headwordOf } from "../../../lib/headword";

export interface Shown {
  word: string;
  pinyin: string;
  image?: string | undefined;
  alt?: string | undefined;
}

type Bank = NonNullable<MockStimulus["bank"]>;

// What a letter stands for: one of the item's answers, or one of its bank.
function lettered(item: TestItem, bank: Bank, key: string): Shown | undefined {
  const option = item.options.find((one) => one.key === key);
  if (option)
    return {
      word: option.word ?? "",
      pinyin: option.pinyin ?? "",
      image: option.image ?? undefined,
      alt: option.alt ?? undefined,
    };
  const entry = bank.find((one) => one.letter === key);
  if (!entry) return undefined;
  const tokens = entry.tokensWithPinyin ?? [];
  return {
    word: entry.word ?? tokens.map((token) => token.hanzi).join(""),
    pinyin: tokens.flatMap((token) => token.pinyin ?? []).join(" "),
    image: entry.image,
    alt: entry.alt,
  };
}

export function rightAnswer(item: TestItem, bank: Bank): Shown {
  const { targetChar, correctOrder, correctKey } = item.answer;
  // A character to write is named by itself, whatever letters its bank has.
  if (targetChar || correctOrder || !correctKey) return headwordOf(item);
  return lettered(item, bank, correctKey) ?? headwordOf(item);
}

// Null for a drawing that was not right: the drawing is not kept.
export function givenAnswer(
  item: TestItem,
  bank: Bank,
  answer: string,
): Shown | null {
  if (answer === "") return null;
  return lettered(item, bank, answer) ?? { word: answer, pinyin: "" };
}
