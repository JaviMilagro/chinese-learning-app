// How near a word is to mastered: three dots for its right days, "✓ Mastered",
// or a cross for a miss (docs/vocabulary.md 5.5 and 5.7). A screen reader is
// told in words.

import type { ReviewItem } from "../../data/functions";
import { isMastered, rightDays, RIGHT_DAYS } from "../../lib/srs";
import { statusTone, toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import tag from "../../ui/Tag.module.css";
import styles from "./marks.module.css";

export interface Mark {
  days: number;
  mastered: boolean;
  // Answered wrong in the round on the screen.
  missed: boolean;
}

const markOf = (item: ReviewItem | undefined, missed: boolean): Mark => ({
  days: item ? rightDays(item).length : 0,
  mastered: !missed && !!item && isMastered(item),
  missed,
});

const daysSaid = (days: number) =>
  `${String(days)} of ${String(RIGHT_DAYS)} days right`;

function Dots({ days }: { days: number }) {
  return (
    <span className={styles.dots} aria-hidden="true">
      {Array.from({ length: RIGHT_DAYS }, (_, i) => (
        <span key={i} data-filled={i < days || undefined} />
      ))}
    </span>
  );
}

// In Browse, where the dots take the place of the word "Learning".
export function LearningDays({ item }: { item: ReviewItem }) {
  const days = rightDays(item).length;
  return (
    <span className={styles.pill}>
      <Dots days={days} />
      <span className={styles.unseen}>Learning, {daysSaid(days)}</span>
    </span>
  );
}

export function MarkOf({ days, mastered, missed }: Mark) {
  if (mastered)
    return (
      <span className={tag.tone} style={toneVariables(statusTone.mastered)}>
        <span aria-hidden="true">✓ </span>
        Mastered
      </span>
    );
  return (
    <span
      className={styles.mark}
      style={missed ? toneVariables(statusTone.mistake) : undefined}
      data-missed={missed || undefined}
    >
      {missed && <span aria-hidden="true">✕</span>}
      <Dots days={missed ? 0 : days} />
      <span className={styles.unseen}>
        {missed ? `Missed, ${daysSaid(0)}` : daysSaid(days)}
      </span>
    </span>
  );
}

export function MarkedWords({
  label,
  words,
}: {
  label: string;
  words: readonly (Mark & { id: string; word: string })[];
}) {
  return (
    <ul className={styles.words} aria-label={label}>
      {words.map(({ id, word, ...mark }) => (
        <li key={id}>
          <span lang="zh-CN">{word}</span> <MarkOf {...mark} />
        </li>
      ))}
    </ul>
  );
}

// The rule, under the marks. After a round of Bubbles that left a word at two
// days it says why: Bubbles cannot give the third.
export const Rule = ({ third = false }: { third?: boolean }) => (
  <p className={styles.rule}>
    Right on {RIGHT_DAYS} different days = mastered
    {third ? ", the 3rd in Pairs or the quiz." : "."}
  </p>
);

// What the word card says of a word under way. The third day is only to be had
// in Pairs and the quiz.
export function CardDays({ item }: { item: ReviewItem }) {
  const days = rightDays(item).length;
  if (isMastered(item)) return <MarkOf days={days} mastered missed={false} />;
  const left = RIGHT_DAYS - days;
  return (
    <div className={styles.days}>
      <p>
        <Dots days={days} /> <strong>{daysSaid(days)}</strong>
      </p>
      {left > 0 && (
        <p>
          {left} more {left === 1 ? "day" : "days"} in{" "}
          {left === 1 ? "Pairs or the quiz." : "Pairs, Bubbles or the quiz."}
        </p>
      )}
    </div>
  );
}

// The marks of the words of a round, from the rows as they are now.
export function marksOf(
  words: readonly Card[],
  items: readonly ReviewItem[],
  missed: ReadonlySet<string>,
) {
  const rows = new Map(items.map((item) => [item.itemKey, item]));
  return words.map(({ id, word }) => ({
    id,
    word,
    ...markOf(rows.get(id), missed.has(id)),
  }));
}
