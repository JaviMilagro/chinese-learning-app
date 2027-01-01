// How a round went, and the words it missed (docs/vocabulary.md 5.6).

import { once } from "../../lib/once";
import { audioUrl } from "../../lib/audio";
import type { Card } from "../../lib/words";
import { AudioButton } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { Dock } from "../../ui/Dock";
import { EmptyState } from "../../ui/EmptyState";
import { useScreenHeading } from "../../ui/focus";
import { WordRow } from "../../ui/WordRow";
import { WordList } from "./Done";
import { MarkedWords, MarkOf, Rule, type Mark } from "./Marks";
import styles from "./quiz.module.css";

export function QuizResults({
  total,
  missed,
  due,
  words,
  onAgain,
  onDone,
  onReview,
}: {
  total: number;
  missed: readonly Card[];
  // Those of them that are started, and so due today. A new word stays new.
  due: readonly Card[];
  // Every word of the round with its mark now.
  words: readonly (Mark & { id: string; word: string })[];
  onAgain: () => void;
  onDone: () => void;
  onReview: () => void;
}) {
  const heading = useScreenHeading("Quiz results");
  const right = total - missed.length;
  const clean = missed.length === 0;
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
        {due.length > 0 && (
          <p className={styles.srs}>
            {due.length === missed.length
              ? "Missed words are due today."
              : "Missed words you have started are due today."}
          </p>
        )}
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
                    <>
                      <MarkOf days={0} mastered={false} missed />
                      {card.audio.word && (
                        <AudioButton
                          src={audioUrl(card.audio.word)}
                          label={`${card.word} ${card.pinyin}`}
                          small
                        />
                      )}
                    </>
                  }
                />
              </li>
            ))}
          </WordList>
        </>
      )}
      <Rule />
      {right > 0 && (
        <MarkedWords
          label="Right answers"
          words={words.filter((word) => !word.missed)}
        />
      )}
      <Dock long>
        {due.length > 0 && (
          <Button onClick={once(onReview)}>Review these</Button>
        )}
        <div className={styles.pair}>
          <Button
            variant={due.length > 0 ? "tinted" : "primary"}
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
