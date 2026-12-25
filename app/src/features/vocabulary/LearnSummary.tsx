import { plural } from "../../lib/format";
import type { Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import { WordRow } from "../../ui/WordRow";
import styles from "./learn.module.css";

export interface Learned {
  card: Card;
  known: boolean;
  // Its first review, such as "Tomorrow".
  when: string;
}

export function LearnSummary({
  learned,
  onDone,
}: {
  learned: readonly Learned[];
  onDone: () => void;
}) {
  const heading = useScreenHeading("Words learned");
  return (
    <>
      <section className={styles.card}>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          Well done!
        </h1>
        <p className={styles.english}>
          {plural(learned.length, "word")} added to your schedule
        </p>
      </section>
      <ul className={styles.rows}>
        {learned.map(({ card, known, when }) => (
          <li key={card.id}>
            <WordRow
              word={card.word}
              pinyin={card.pinyin}
              meanings={card.meanings}
              trailing={
                <span className={styles.badge}>
                  {known ? "Already know" : "In review"} · {when}
                </span>
              }
            />
          </li>
        ))}
      </ul>
      <Button onClick={onDone}>Back to Vocabulary</Button>
    </>
  );
}
