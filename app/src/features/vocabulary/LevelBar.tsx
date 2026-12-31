// The bar of the words of one level: how many are mastered, on the Today card,
// at the end of a round and at the end of "Words I know"
// (docs/vocabulary.md 5.1).

import { count } from "../../lib/format";
import { byId } from "../../lib/levels";
import { statusTone, toneVariables } from "../../lib/theme";
import styles from "./levelBar.module.css";

export function LevelBar({
  level,
  total,
  mastered,
  learning,
  legend = false,
}: {
  level: number;
  total: number;
  mastered: number;
  learning: number;
  // The counts under the bar, on the Today card alone.
  legend?: boolean;
}) {
  const share = (n: number) => `${String((n / total) * 100)}%`;
  return (
    <div className={styles.level} style={toneVariables(statusTone.mastered)}>
      <div className={styles.head}>
        <h2>{byId(level).label} words</h2>
        <span>
          {count(mastered)} / {count(total)} mastered
        </span>
      </div>
      <div className={styles.bar} aria-hidden="true">
        <span className={styles.mastered} style={{ width: share(mastered) }} />
        <span className={styles.learning} style={{ width: share(learning) }} />
      </div>
      {legend && (
        <ul className={styles.legend}>
          <li className={styles.mastered}>{count(mastered)} mastered</li>
          <li className={styles.learning}>{count(learning)} learning</li>
          <li>{count(total - mastered - learning)} new</li>
        </ul>
      )}
    </div>
  );
}
