// The end of a game's round (docs/vocabulary.md 5.7): a stamp for each item of
// it, missed or not, and one line on what comes next.

import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import styles from "./games.module.css";

export function RoundDone({
  stamps,
  next,
  onAgain,
  onDone,
}: {
  stamps: readonly { id: string; word: string }[];
  next: string;
  onAgain: () => void;
  onDone: () => void;
}) {
  const heading = useScreenHeading("Round done");
  return (
    <>
      <div className={styles.end}>
        <h1 ref={heading} tabIndex={-1} className={styles.endTitle}>
          Round done
        </h1>
        <ul className={styles.stamps} aria-label="This round">
          {stamps.map(({ id, word }) => (
            <li key={id} lang="zh-CN">
              {word}
            </li>
          ))}
        </ul>
        <p className={styles.next}>{next}</p>
      </div>
      <div className={styles.foot}>
        <Button
          onClick={(clicks) => {
            if (clicks < 2) onAgain();
          }}
        >
          Play again
        </Button>
        <Button variant="neutral" onClick={onDone}>
          Done
        </Button>
      </div>
    </>
  );
}
