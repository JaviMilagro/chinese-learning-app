import { useEffect } from "react";
import { Link, useNavigate } from "react-router";
import {
  storeKnown,
  useReady,
  useReviewItems,
  useWordsMemory,
  type ReviewItem,
} from "../../data/functions";
import { DAILY_WORDS } from "../../lib/config";
import { byId } from "../../lib/levels";
import { wordsToAsk } from "../../lib/known";
import { levelProgress } from "../../lib/progress";
import { formatDue } from "../../lib/srs";
import { statusTone, toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { CardLink } from "../../ui/CardLink";
import { Loading } from "../../ui/Loading";
import { LevelBar } from "./LevelBar";
import { ReadyCard } from "./ReadyCard";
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
  quiet,
}: {
  items: readonly ReviewItem[];
  level: number;
  waiting: readonly ReviewWord[];
  now: Date;
  // Under the Ready card, which is then what the screen is for.
  quiet: boolean;
}) {
  const navigate = useNavigate();
  const next = nextDue(items, level);
  const none = next
    ? `All caught up for today · Next review ${formatDue(next, now)}`
    : "Your review queue starts tomorrow once you learn your first words.";
  return (
    <section
      className={`${String(styles.card)} ${waiting.length > 0 && !quiet ? String(styles.waiting) : ""}`}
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
          variant={quiet ? "tinted" : "primary"}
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
  const memory = useWordsMemory();
  const ready = useReady(level, cards);
  // A screen of "Words I know" left unstored, as when the app was closed on it.
  const unstored = !!items && !!memory?.pending;
  useEffect(() => {
    // A failure is said by the app.
    if (unstored) void storeKnown().catch(() => undefined);
  }, [unstored]);
  if (items === undefined) return <Loading />;
  const { done, words } = dailyWords(cards, level, items, now);
  const counts = levelProgress(cards, level, items);
  const unasked = memory
    ? wordsToAsk(cards, level, items, memory).length > 0
    : false;
  const first = !items.some((item) => item.startedAt !== null);
  const games = listedGames(level);
  const quiz = Math.min(ROUND, metWords(cards, level, items).length);
  const queue = reviewWords(items, level, cards, now);
  const waiting = queue.length > 0;
  const review = (
    <ReviewCard
      items={items}
      level={level}
      waiting={queue}
      now={now}
      quiet={ready}
    />
  );
  // A learner with nothing to review starts with the new words.
  const reviewFirst = waiting || !first;
  return (
    <>
      {ready && (
        <ReadyCard
          level={level}
          mastered={counts.mastered}
          total={counts.total}
        />
      )}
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
                variant={waiting || ready ? "tinted" : "primary"}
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
        {unasked && (
          <p className={styles.known}>
            <span>Know some of {byId(level).label} already?</span>
            <Link to="/vocabulary/known">
              Words I know <span aria-hidden="true">›</span>
            </Link>
          </p>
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
      <section className={`${String(styles.card)} ${String(styles.progress)}`}>
        <LevelBar level={level} {...counts} legend />
      </section>
    </>
  );
}
