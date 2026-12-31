// The end of a game's round (docs/vocabulary.md 5.7): a stamp for each item of
// it, missed or not, and one line on what comes next.

import type { ReactNode } from "react";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import styles from "./games.module.css";
import { once } from "../../lib/once";

export function RoundDone({
  stamps,
  summary,
  next,
  onAgain,
  onDone,
}: {
  stamps: readonly { id: string; word: string }[];
  // In place of the stamps, for a game that counts towards mastered.
  summary?: ReactNode;
  next: string;
  // Without it there was nothing to score: the line and "Done" alone.
  onAgain: (() => void) | undefined;
  onDone: () => void;
}) {
  const heading = useScreenHeading("Round done");
  return (
    <>
      <div className={styles.end}>
        <h1
          ref={heading}
          tabIndex={-1}
          className={onAgain ? styles.endTitle : styles.unseen}
        >
          Round done
        </h1>
        {onAgain &&
          (summary ?? (
            <ul className={styles.stamps} aria-label="This round">
              {stamps.map(({ id, word }) => (
                <li key={id} lang="zh-CN">
                  {word}
                </li>
              ))}
            </ul>
          ))}
        <p className={styles.next}>{next}</p>
      </div>
      <div className={styles.foot}>
        {onAgain && <Button onClick={once(onAgain)}>Play again</Button>}
        <Button variant="neutral" onClick={once(onDone)}>
          Done
        </Button>
      </div>
    </>
  );
}
