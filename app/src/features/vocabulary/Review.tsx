// A review session: recall cards, the rating bar and the summary, which has no address of its own (docs/vocabulary.md 5.3, 5.4).
// Every rating is stored as it is made, so leaving loses nothing.

import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router";
import {
  putReviews,
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import { prefetchClips } from "../../lib/audio";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { byId } from "../../lib/levels";
import { formatDays, type Rating } from "../../lib/srs";
import type { Card } from "../../lib/words";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { RatingBar } from "../../ui/RatingBar";
import { SectionBackground } from "../../ui/SectionBackground";
import { useToast } from "../../ui/Toast";
import styles from "./review.module.css";
import { Back, Front } from "./ReviewCard";
import {
  answer,
  buttonDays,
  finished,
  retryOf,
  reviewWords,
  startSession,
  type Session,
} from "./reviewRound";
import { ReviewSummary } from "./ReviewSummary";
import { useLeave } from "../../ui/useLeave";
import { tapCounts } from "../../lib/once";
import { WithCards } from "./WithCards";

function Round({
  level,
  cards,
  start,
  onLeave,
}: {
  level: number;
  cards: readonly Card[];
  start: Session;
  onLeave: () => void;
}) {
  const [session, setSession] = useState(start);
  // The card on screen shows its answer, and can be rated.
  const [answered, setAnswered] = useState(false);
  const [ended, setEnded] = useState(false);
  const [toast, say] = useToast();

  const { queue, at, rated } = session;
  const current = queue[at];
  if (ended || !current)
    return (
      <ReviewSummary
        level={level}
        cards={cards}
        session={session}
        onDone={onLeave}
      />
    );

  const retry = retryOf(session);
  // The bar counts words, not cards: a word that comes back is not one more.
  const done = finished(session);
  const total = new Set(queue).size;
  const place = `${String(done + 1)} / ${String(total)}`;
  const rate = (rating: Rating) => {
    const next = answer(session, rating, new Date());
    // Nothing goes on saying when a word comes back if that was not saved.
    if (next.update)
      putReviews([next.update]).catch(() => {
        say(null);
      });
    setSession(next.session);
    setAnswered(false);
    const comes =
      rating === "again" && next.session.queue.length > queue.length
        ? "in this session"
        : next.update && formatDays(next.update.intervalDays).toLowerCase();
    // Not the word: it may be the answer to what comes next.
    say(
      comes && next.session.at < next.session.queue.length
        ? `Back ${comes}`
        : null,
    );
    scrollTo(0, 0);
  };
  return (
    <>
      <ProgressHeader
        backLabel="Back to Vocabulary"
        onBack={onLeave}
        label={`${byId(level).label} REVIEW`}
        current={done + 1}
        total={total}
        count={retry > 0 ? `${place} · Retry` : place}
      />
      {toast}
      {answered ? (
        <Back word={current} retry={retry} />
      ) : (
        <Front
          word={current}
          retry={retry}
          onShow={() => {
            setAnswered(true);
          }}
        />
      )}
      {/* On a phone at the foot of the screen, after a card however long. */}
      <div className={styles.foot}>
        {answered && (
          <>
            <p className={styles.asks}>
              <strong>How well did you remember?</strong>
              <span>Sets next review</span>
            </p>
            <RatingBar days={buttonDays(session)} onRate={rate} />
          </>
        )}
        <button
          type="button"
          className={styles.end}
          onClick={(event) => {
            // Not the second click of a double tap on the last rating.
            if (!tapCounts(event.detail)) return;
            say(null);
            // With nothing rated there is nothing to sum up.
            if (rated.length === 0) onLeave();
            else setEnded(true);
            scrollTo(0, 0);
          }}
        >
          End session &amp; view summary
        </button>
      </div>
    </>
  );
}

// The session is made once, when the rows are read: rating does not change it.
function Chosen({
  level,
  cards,
  items,
  first,
  onLeave,
}: {
  level: number;
  cards: readonly Card[];
  items: readonly ReviewItem[];
  // The quiz's missed words.
  first: readonly string[] | undefined;
  onLeave: () => void;
}) {
  const [start] = useState(() =>
    startSession(reviewWords(items, level, cards, new Date(), first)),
  );
  useEffect(() => {
    void prefetchClips(
      start.queue.flatMap(({ card }) =>
        card ? [card.audio.word, card.audio.example] : [],
      ),
    );
  }, [start]);
  if (start.queue.length === 0) return <Navigate to="/vocabulary" replace />;
  return <Round level={level} cards={cards} start={start} onLeave={onLeave} />;
}

export function Review() {
  const level = useProfile()?.hskLevel;
  const items = useReviewItems("word");
  const location = useLocation();
  const state = location.state as { first?: readonly string[] } | null;
  const first = state?.first;
  const leave = useLeave("/vocabulary");

  return (
    <SectionBackground section="vocabulary">
      {level && items ? (
        // Every level: a saved word may be above the learner's.
        <WithCards key={level} level={CONTENT_MAX_LEVEL}>
          {(cards) => (
            <Chosen
              level={level}
              cards={cards}
              items={items}
              first={first}
              onLeave={leave}
            />
          )}
        </WithCards>
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
