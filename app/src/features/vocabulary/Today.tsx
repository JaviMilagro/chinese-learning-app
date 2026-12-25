import { useNavigate } from "react-router";
import { useReviewItems } from "../../data/functions";
import { byId } from "../../lib/levels";
import { count, plural } from "../../lib/format";
import { statusTone, toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { Loading } from "../../ui/Loading";
import { DAILY_WORDS, dailyWords, progress } from "./daily";
import styles from "./today.module.css";
import { useNow } from "./useNow";

// "Daily Life", "Daily Life & Education" or "Daily Life to Workplace".
function topicRange(words: readonly Card[]) {
  const topics = [...new Set(words.map((word) => word.topic))];
  return topics.length > 2
    ? `${String(topics[0])} to ${String(topics.at(-1))}`
    : topics.join(" & ");
}

export function Today({
  level,
  cards,
}: {
  level: number;
  cards: readonly Card[];
}) {
  const items = useReviewItems("word");
  const navigate = useNavigate();
  const now = useNow(items);
  if (items === undefined) return <Loading />;
  const { done, words } = dailyWords(cards, level, items, now);
  const { total, mastered, learning } = progress(cards, items);
  const first = !items.some((item) => item.startedAt !== null);
  const label =
    done >= DAILY_WORDS
      ? `Learn ${plural(words.length, "extra word")}`
      : first
        ? `Start your first ${plural(words.length, "word")}`
        : `Learn ${plural(words.length, "new word")}`;
  const share = (n: number) => `${String((n / total) * 100)}%`;
  return (
    <>
      <section className={styles.card}>
        <div className={styles.head}>
          <div>
            <h2>Today&rsquo;s new words</h2>
            <p>
              {words.length > 0
                ? topicRange(words)
                : `You have started every ${byId(level).label} word.`}
            </p>
          </div>
          <span
            className={styles.goal}
            style={toneVariables(statusTone.mastered)}
          >
            {Math.min(done, DAILY_WORDS)} / {DAILY_WORDS}
          </span>
        </div>
        {words.length > 0 && (
          <>
            <ul className={styles.tiles}>
              {words.map((word) => (
                <li key={word.id}>
                  <span lang="zh-CN">{word.word}</span>
                  <span>{word.pinyin}</span>
                </li>
              ))}
            </ul>
            <Button onClick={() => void navigate("/vocabulary/learn")}>
              {label}
            </Button>
          </>
        )}
      </section>
      <section
        className={`${String(styles.card)} ${String(styles.progress)}`}
        style={toneVariables(statusTone.mastered)}
      >
        <div className={styles.head}>
          <h2>{byId(level).label} word list</h2>
          <span>
            {count(mastered + learning)} / {count(total)}
          </span>
        </div>
        <div className={styles.bar} aria-hidden="true">
          <span
            className={styles.mastered}
            style={{ width: share(mastered) }}
          />
          <span
            className={styles.learning}
            style={{ width: share(learning) }}
          />
        </div>
        <ul className={styles.legend}>
          <li className={styles.mastered}>{count(mastered)} mastered</li>
          <li className={styles.learning}>{count(learning)} learning</li>
          <li>{count(total - mastered - learning)} new</li>
        </ul>
      </section>
    </>
  );
}
