// What a round of Bubbles or Pairs shows of each word at its end: its mark, the
// rule, and how far the level is (docs/vocabulary.md 5.7).

import type { ReviewItem } from "../../data/functions";
import { levelProgress } from "../../lib/progress";
import { localDate, rightDays, type MasteryGame } from "../../lib/srs";
import type { Card } from "../../lib/words";
import { LevelBar } from "./LevelBar";
import { MarkedWords, marksOf, Rule } from "./Marks";

// Whether a word answered right in Bubbles stayed at two days that are both
// behind: the third is not to be had there.
const heldAtTwo = (item: ReviewItem, today: string) => {
  const days = rightDays(item);
  return days.length === 2 && (days.at(-1) ?? "") < today;
};

export function RoundMarks({
  game,
  level,
  cards,
  items,
  words,
  missed,
}: {
  game: MasteryGame;
  level: number;
  // Those of the level and below.
  cards: readonly Card[];
  items: readonly ReviewItem[];
  words: readonly Card[];
  // The words whose first answer was wrong.
  missed: ReadonlySet<string>;
}) {
  const today = localDate(new Date());
  const played = new Set(words.map((word) => word.id));
  const third =
    game === "bubbles" &&
    items.some(
      (item) =>
        played.has(item.itemKey) &&
        !missed.has(item.itemKey) &&
        heldAtTwo(item, today),
    );
  return (
    <>
      <MarkedWords label="This round" words={marksOf(words, items, missed)} />
      <Rule third={third} />
      <LevelBar level={level} {...levelProgress(cards, level, items)} />
    </>
  );
}
