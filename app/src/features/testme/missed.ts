// A missed question on the results: what it is called, and where it goes
// (docs/test-me.md §5.4).

import {
  addToRetest,
  saveCharacters,
  saveWords,
  useRetest,
  useReviewItems,
} from "../../data/functions";
import { characters } from "../../lib/characters";
import type { TestItem } from "../../lib/content-types";
import { findWord } from "../../lib/words";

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

// The level of the card: a quiz may ask a word of a lower level.
async function cardLevel(id: string, highest: number) {
  for (let level = highest; level > 1; level--)
    if (await findWord(id, level)) return level;
  return 1;
}

// Which of the questions are where they belong, and the way to send the rest.
export function useRouting() {
  const words = useReviewItems("word");
  const chars = useReviewItems("character");
  const retests = useRetest();
  const saved = (rows: typeof words, key: string) =>
    rows?.some((row) => row.itemKey === key && row.savedAt !== null) ?? false;

  const sent = ({ itemId, review }: TestItem) => {
    if (review.destination === "vocabulary")
      return saved(words, review.vocabWordId ?? "");
    if (review.destination === "writing")
      return saved(chars, review.targetChar ?? "");
    return retests?.some((retest) => retest.itemId === itemId) ?? false;
  };

  const send = async (items: readonly TestItem[]) => {
    const to = (destination: TestItem["review"]["destination"]) =>
      items.filter((item) => item.review.destination === destination);
    await addToRetest(to("retest").map((item) => item.itemId));
    await saveCharacters(
      to("writing").flatMap(({ review }) => {
        const card = characters.find((c) => c.char === review.targetChar);
        return card ? [{ itemKey: card.char, level: card.level }] : [];
      }),
      "test",
    );
    await saveWords(
      await Promise.all(
        to("vocabulary").flatMap(({ level, review: { vocabWordId } }) =>
          vocabWordId
            ? [
                cardLevel(vocabWordId, level).then((found) => ({
                  itemKey: vocabWordId,
                  level: found,
                })),
              ]
            : [],
        ),
      ),
      "test",
    );
  };

  return { sent, send };
}
