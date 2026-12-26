// How a round went, and the words it missed (docs/vocabulary.md 5.6).

import { audioUrl } from "../../lib/audio";
import type { Card } from "../../lib/words";
import { AudioButton } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { Dock } from "../../ui/Dock";
import { EmptyState } from "../../ui/EmptyState";
import { useScreenHeading } from "../../ui/focus";
import { WordRow } from "../../ui/WordRow";
import { WordList } from "./Done";
import styles from "./quiz.module.css";

function note(missed: number, total: number) {
  if (missed === 0)
    return "Practice only — your review schedule stays the same.";
  return missed === total
    ? "Practice only — missed words are due today."
    : "Practice only — correct words stay on schedule; missed words are due today.";
}

export function QuizResults({
  total,
  missed,
  onAgain,
  onDone,
  onReview,
}: {
  total: number;
  missed: readonly Card[];
  onAgain: () => void;
  onDone: () => void;
  onReview: () => void;
}) {
  const heading = useScreenHeading("Quiz results");
  const right = total - missed.length;
  const clean = missed.length === 0;
  // The second click of a double tap on "See results" lands here.
  const once = (act: () => void) => (clicks: number) => {
    if (clicks < 2) act();
  };
  return (
    <>
      <section className={styles.prompt}>
        <div className={styles.result}>
          <span className={styles.score}>
            {right} / {total}
          </span>
          <div>
            <h1 ref={heading} tabIndex={-1} className={styles.title}>
              {clean
                ? "Clean sweep!"
                : right / total >= 0.6
                  ? "Nice work!"
                  : "Round complete"}
            </h1>
            <p>
              {right} right · {missed.length} missed
            </p>
          </div>
        </div>
        <p className={styles.srs}>{note(missed.length, total)}</p>
      </section>
      {clean ? (
        <EmptyState title="No missed words">
          Every word in this round was answered right.
        </EmptyState>
      ) : (
        <>
          <WordList title={`Missed words (${String(missed.length)})`}>
            {missed.map((card) => (
              <li key={card.id}>
                <WordRow
                  tinted
                  word={card.word}
                  pinyin={card.pinyin}
                  meanings={[card.gloss]}
                  trailing={
                    card.audio.word && (
                      <AudioButton
                        src={audioUrl(card.audio.word)}
                        label={`${card.word} ${card.pinyin}`}
                        small
                      />
                    )
                  }
                />
              </li>
            ))}
          </WordList>
        </>
      )}
      <Dock>
        {!clean && <Button onClick={once(onReview)}>Review these</Button>}
        <div className={styles.pair}>
          <Button
            variant={clean ? "primary" : "tinted"}
            onClick={once(onAgain)}
          >
            Play again
          </Button>
          <Button variant="neutral" onClick={once(onDone)}>
            Done
          </Button>
        </div>
      </Dock>
    </>
  );
}
