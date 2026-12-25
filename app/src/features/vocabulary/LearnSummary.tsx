import { plural } from "../../lib/format";
import { statusTone, toneVariables, type Tone } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import { WordRow } from "../../ui/WordRow";
import styles from "./learn.module.css";

interface Learned {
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
  const counted = (known: boolean, label: string, tone: Tone) => {
    const words = learned.filter((word) => word.known === known);
    return (
      <p className={styles.count} style={toneVariables(tone)}>
        <strong>{words.length}</strong>
        {/* One day for all of them, unless midnight came between. */}
        {words[0] && words.every((word) => word.when === words[0]?.when)
          ? `${label} · ${words[0].when}`
          : label}
      </p>
    );
  };
  return (
    <>
      <section className={styles.card}>
        <div className={styles.done}>
          <span
            className={styles.tick}
            style={toneVariables(statusTone.mastered)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={styles.tickIcon}
            >
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <div>
            <h1 ref={heading} tabIndex={-1} className={styles.title}>
              Well done!
            </h1>
            <p className={styles.english}>
              {plural(learned.length, "word")} added to your schedule
            </p>
          </div>
        </div>
        <div className={styles.counts}>
          {counted(false, "Added to review", statusTone.learning)}
          {counted(true, "Already know", statusTone.mastered)}
        </div>
      </section>
      <h2 className={styles.learnedTitle}>New words learned</h2>
      <ul className={styles.rows}>
        {learned.map(({ card, known, when }) => (
          <li key={card.id}>
            <WordRow
              word={card.word}
              pinyin={card.pinyin}
              meanings={card.meanings}
              trailing={
                <span
                  className={styles.badge}
                  style={toneVariables(
                    known ? statusTone.mastered : statusTone.learning,
                  )}
                >
                  {known ? "Already know" : "In review"} · {when}
                </span>
              }
            />
          </li>
        ))}
      </ul>
      {/* The second tap of a double tap on the last word lands here. */}
      <Button
        onClick={(clicks) => {
          if (clicks < 2) onDone();
        }}
      >
        Back to Vocabulary
      </Button>
    </>
  );
}
