// A review session: recall cards or the gap-fill, one rating bar for both, and
// the summary, which has no address of its own (docs/vocabulary.md 5.3, 5.4).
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
import { synonymGroups, type Card } from "../../lib/words";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { RatingBar } from "../../ui/RatingBar";
import { SectionBackground } from "../../ui/SectionBackground";
import { useToast } from "../../ui/Toast";
import { makeBanks, swapGroups, type Bank } from "./gapFill";
import styles from "./review.module.css";
import { Back, Front } from "./ReviewCard";
import { ReviewGap } from "./ReviewGap";
import {
  answer,
  buttonDays,
  finished,
  gapsFirst,
  retryOf,
  reviewWords,
  startSession,
  type ReviewWord,
  type Session,
} from "./reviewRound";
import { ReviewSummary } from "./ReviewSummary";
import { useLeave } from "./useLeave";
import { useLoaded } from "./useCards";
import { WhenRead, WithCards } from "./WithCards";

// What the gap-fill keeps out of one bank: synonyms and words that would fit.
const gapGroups = async () =>
  (await Promise.all([synonymGroups(), swapGroups()])).flat();

function Round({
  level,
  cards,
  start,
  banks,
  onLeave,
}: {
  level: number;
  cards: readonly Card[];
  start: Session;
  banks: readonly Bank[];
  onLeave: () => void;
}) {
  const [session, setSession] = useState(start);
  const [gapFill, setGapFill] = useState(false);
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
  const place = `${String(done.size + 1)} / ${String(total)}`;
  const bankOf = ({ card }: ReviewWord) =>
    banks.find((b) => card && b.words.includes(card));
  const bank = bankOf(current);
  const hasGap = (word: ReviewWord) => bankOf(word) !== undefined;
  const rate = (rating: Rating) => {
    const next = answer(session, rating, new Date());
    if (next.update) void putReviews([next.update]);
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
  // A word again, or the other way of asking it, starts closed.
  const key = `${String(at)} ${String(gapFill)}`;

  return (
    <>
      <ProgressHeader
        backLabel="Back to Vocabulary"
        onBack={onLeave}
        label={`${byId(level).label} REVIEW`}
        current={done.size + 1}
        total={total}
        count={retry > 0 ? `${place} · Retry` : place}
        trailing={
          // While any word still to come has a gap, not only the one in front.
          queue.slice(at).some(hasGap) && (
            <button
              type="button"
              className={styles.mode}
              aria-pressed={gapFill}
              onClick={() => {
                // So a gap appears at once. "Cards" moves nothing.
                if (!gapFill) setSession(gapsFirst(session, hasGap));
                setGapFill(!gapFill);
                setAnswered(false);
              }}
            >
              {gapFill ? "Cards" : "Gap-fill"}
            </button>
          )
        }
      />
      {toast}
      {gapFill && current.card && bank ? (
        <ReviewGap
          key={key}
          card={current.card}
          bank={bank}
          level={level}
          done={done}
          retry={retry}
          checked={answered}
          onCheck={() => {
            setAnswered(true);
          }}
        />
      ) : answered ? (
        <Back key={key} word={current} retry={retry} />
      ) : (
        <Front
          key={key}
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
              <strong>
                {gapFill && current.card && bank
                  ? `Rate ${current.word} (${current.pinyin})`
                  : "How well did you remember?"}
              </strong>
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
            if (event.detail > 1) return;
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
  groups,
  items,
  first,
  onLeave,
}: {
  level: number;
  cards: readonly Card[];
  groups: readonly (readonly string[])[];
  items: readonly ReviewItem[];
  // The quiz's missed words.
  first: readonly string[] | undefined;
  onLeave: () => void;
}) {
  const [{ start, banks }] = useState(() => {
    const start = startSession(
      reviewWords(items, level, cards, new Date(), first),
    );
    // A saved word above the level, or with no card, is a flashcard only.
    const gapped = start.queue.flatMap(({ card }) =>
      card && card.level <= level ? [card] : [],
    );
    return { start, banks: makeBanks(gapped, level, cards, items, groups) };
  });
  useEffect(() => {
    void prefetchClips(
      start.queue.flatMap(({ card }) =>
        card ? [card.audio.word, card.audio.example] : [],
      ),
    );
  }, [start]);
  if (start.queue.length === 0) return <Navigate to="/vocabulary" replace />;
  return (
    <Round
      level={level}
      cards={cards}
      start={start}
      banks={banks}
      onLeave={onLeave}
    />
  );
}

export function Review() {
  const level = useProfile()?.hskLevel;
  const items = useReviewItems("word");
  const groups = useLoaded(gapGroups);
  const location = useLocation();
  const state = location.state as { first?: readonly string[] } | null;
  const first = state?.first;
  const leave = useLeave();

  return (
    <SectionBackground section="vocabulary">
      {level && items ? (
        // Every level: a saved word may be above the learner's.
        <WithCards key={level} level={CONTENT_MAX_LEVEL}>
          {(cards) => (
            <WhenRead value={groups}>
              {(groups) => (
                <Chosen
                  level={level}
                  cards={cards}
                  groups={groups}
                  items={items}
                  first={first}
                  onLeave={leave}
                />
              )}
            </WhenRead>
          )}
        </WithCards>
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
