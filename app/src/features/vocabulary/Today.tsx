import { useNavigate } from "react-router";
import { useReviewItems, type ReviewItem } from "../../data/functions";
import { DAILY_WORDS } from "../../lib/config";
import { byId } from "../../lib/levels";
import { progress } from "../../lib/progress";
import { count } from "../../lib/format";
import { formatDue } from "../../lib/srs";
import { statusTone, toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { CardLink } from "../../ui/CardLink";
import { Loading } from "../../ui/Loading";
import { dailyWords, learnLabel, topicRange } from "./daily";
import { listedGames } from "./gameList";
import { Chevron, GamesIcon, QuizIcon } from "./icons";
import { FEWEST, metWords, ROUND } from "./quizRound";
import {
  nextDue,
  reviewWords,
  waitingLine,
  type ReviewWord,
} from "./reviewRound";
import styles from "./today.module.css";
import { useNow } from "../../ui/useNow";
import { tapCounts } from "../../lib/once";

function ReviewCard({
  items,
  level,
  waiting,
  now,
}: {
  items: readonly ReviewItem[];
  level: number;
  waiting: readonly ReviewWord[];
  now: Date;
}) {
  const navigate = useNavigate();
  const next = nextDue(items, level);
  const none = next
    ? `All caught up for today · Next review ${formatDue(next, now)}`
    : "Your review queue starts tomorrow once you learn your first words.";
  return (
    <section
      className={`${String(styles.card)} ${waiting.length > 0 ? String(styles.waiting) : ""}`}
    >
      <div className={styles.review}>
        <p className={styles.due}>
          <strong>{waiting.length}</strong> due
        </p>
        <div className={styles.head}>
          <h2>Review due words</h2>
          <p>{waiting.length > 0 ? waitingLine(waiting, now) : none}</p>
        </div>
      </div>
      {waiting.length > 0 && (
        <Button
          onClick={(clicks) => {
            if (tapCounts(clicks)) void navigate("/vocabulary/review");
          }}
        >
          Start review
        </Button>
      )}
    </section>
  );
}

// A button's words with the arrow that follows them.
function Led({ label }: { label: string }) {
  const cut = label.lastIndexOf(" ") + 1;
  return (
    <span>
      {label.slice(0, cut)}
      <span className={styles.last}>
        {label.slice(cut)}
        <Chevron />
      </span>
    </span>
  );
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
  const games = listedGames(level);
  const quiz = Math.min(ROUND, metWords(cards, level, items).length);
  const queue = reviewWords(items, level, cards, now);
  const waiting = queue.length > 0;
  const review = (
    <ReviewCard items={items} level={level} waiting={queue} now={now} />
  );
  // A learner with nothing to review starts with the new words.
  const reviewFirst = waiting || !first;
  const share = (n: number) => `${String((n / total) * 100)}%`;
  return (
    <>
      {reviewFirst && review}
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
            <div className={styles.action}>
              <Button
                variant={waiting ? "tinted" : "primary"}
                onClick={(clicks) => {
                  // A second click would open the session twice.
                  if (tapCounts(clicks)) void navigate("/vocabulary/learn");
                }}
              >
                <Led label={learnLabel(done, first, words.length)} />
              </Button>
            </div>
          </>
        )}
      </section>
      {!reviewFirst && review}
      {quiz >= FEWEST && (
        <CardLink
          to="/vocabulary/quiz"
          icon={<QuizIcon />}
          title={`Word quiz · ${String(quiz)} words`}
          text="Multiple choice · Chinese ↔ English"
        />
      )}
      {games.length > 0 && (
        <CardLink
          to="/vocabulary/games"
          icon={<GamesIcon />}
          title="Games"
          text={games.map((game) => game.name).join(" · ")}
        />
      )}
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
