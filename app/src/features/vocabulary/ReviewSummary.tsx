// What a session did, word by word (docs/vocabulary.md 5.4).

import { useLocation, useNavigate } from "react-router";
import { useReviewItems } from "../../data/functions";
import { capitalize, plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { ratingTone, statusTone, toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { Disclosure } from "../../ui/Disclosure";
import { useScreenHeading } from "../../ui/focus";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { RATINGS } from "../../ui/RatingBar";
import { RatingPill } from "../../ui/RatingPill";
import { WordRow } from "../../ui/WordRow";
import { dailyWords, learnLabel } from "./daily";
import styles from "./review.module.css";
import type { Session } from "./reviewRound";

export function ReviewSummary({
  level,
  cards,
  session: { queue, rated },
  onDone,
}: {
  level: number;
  cards: readonly Card[];
  session: Session;
  onDone: () => void;
}) {
  const heading = useScreenHeading("Review summary");
  const navigate = useNavigate();
  const { key } = useLocation();
  const items = useReviewItems("word") ?? [];
  const next = dailyWords(cards, level, items, new Date());
  const tomorrow = rated.filter((r) => r.state.intervalDays === 1).length;
  const reviewed = rated.flatMap((done) => {
    const word = queue.find((w) => w.item.itemKey === done.itemKey);
    return word ? [{ ...done, word }] : [];
  });
  // A level is named only when every word is of it.
  const levels = new Set(
    reviewed.map(({ word }) => word.card?.level ?? word.item.level),
  );
  const [only] = levels;
  const noun = levels.size === 1 && only ? `${byId(only).label} word` : "word";
  const { label } = byId(level);
  return (
    <>
      <div
        className={styles.complete}
        style={toneVariables(statusTone.mastered)}
      >
        <ProgressHeader
          backLabel="Back to Vocabulary"
          onBack={onDone}
          label={`${label} SUMMARY`}
          current={rated.length}
          total={rated.length}
        />
      </div>
      <section className={styles.card}>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          Well done!
        </h1>
        <p className={styles.english}>
          {plural(rated.length, noun)} reviewed · {tomorrow} due tomorrow
        </p>
        <Disclosure label="Rating breakdown">
          <ul className={styles.tiles}>
            {RATINGS.map((rating) => (
              <li key={rating} style={toneVariables(ratingTone[rating])}>
                <strong>
                  {rated.filter((r) => r.rating === rating).length}
                </strong>{" "}
                {capitalize(rating)}
              </li>
            ))}
          </ul>
        </Disclosure>
      </section>
      <h2 className={styles.listTitle}>Words in this session</h2>
      <ul className={styles.rows}>
        {reviewed.map(({ itemKey, rating, state, word }) => (
          <li key={itemKey}>
            <WordRow
              word={word.word}
              pinyin={word.pinyin}
              meanings={word.meanings}
              trailing={
                <RatingPill rating={rating} days={state.intervalDays} />
              }
            />
          </li>
        ))}
      </ul>
      {/* The second tap of a double tap on the last rating lands here. */}
      <Button
        onClick={(clicks) => {
          if (clicks < 2) onDone();
        }}
      >
        Back to Vocabulary
      </Button>
      {next.words.length > 0 && (
        <Button
          variant="secondary"
          onClick={(clicks) => {
            // In this screen's place, unless the app was opened on the
            // review: Back would then leave the app.
            if (clicks < 2)
              void navigate("/vocabulary/learn", {
                replace: key !== "default",
              });
          }}
        >
          {learnLabel(next.done, false, next.words.length)}
        </Button>
      )}
    </>
  );
}
