// Meeting words: the cards of a deck, then what was decided about each
// (docs/vocabulary.md 5.2). The address names the word.

import { useState } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import { putReviews, useProfile, useReviewItems } from "../../data/functions";
import { byId } from "../../lib/levels";
import { capitalize } from "../../lib/format";
import {
  addToReview,
  formatDue,
  NEW_STATE,
  schedule,
  status,
  type SrsState,
} from "../../lib/srs";
import { statusTone, toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { StatusTag } from "../../ui/StatusTag";
import { LearnSummary } from "./LearnSummary";
import styles from "./learn.module.css";
import { useNow } from "./useNow";
import { WithCards } from "./WithCards";
import { WordCard } from "./WordCard";

// docs/srs.md, Vocabulary Learn: what each button stores.
const decide = (state: SrsState, known: boolean, now: Date) =>
  known ? schedule(state, "easy", now) : addToReview(state, now);

// When a word decided now comes back. Both buttons give it a due date.
const comesBack = (next: SrsState, now: Date) =>
  capitalize(formatDue(String(next.dueAt), now));

function Footer({
  state,
  last,
  onDecide,
  onDone,
}: {
  state: SrsState;
  last: boolean;
  onDecide: (known: boolean) => void;
  onDone: () => void;
}) {
  const now = useNow(state);
  // A word already started keeps its schedule: there is nothing to decide.
  if (state.startedAt !== null)
    return (
      <div className={styles.footer}>
        <p className={styles.schedule}>
          <StatusTag status={status(state, now)} />
          {state.dueAt && ` Next review: ${formatDue(state.dueAt, now)}`}
        </p>
        <Button onClick={onDone}>Done</Button>
      </div>
    );
  const when = (known: boolean) => comesBack(decide(state, known, now), now);
  // The second click of a double tap would decide the next word unseen.
  const choose = (known: boolean) => (clicks: number) => {
    if (clicks < 2) onDecide(known);
  };
  return (
    <div className={styles.footer}>
      <Button variant="secondary" onClick={choose(true)}>
        Already know <span className={styles.when}>{when(true)}</span>
      </Button>
      <Button onClick={choose(false)}>
        {last ? "Add & finish" : "Add to review"}{" "}
        <span className={styles.when}>{when(false)}</span>
      </Button>
    </div>
  );
}

function Deck({
  cards,
  label,
  summary,
  onDone,
}: {
  cards: readonly Card[];
  label: string;
  summary: string;
  onDone: () => void;
}) {
  const items = useReviewItems("word");
  // What was decided about each card so far.
  const [answers, setAnswers] = useState<readonly boolean[]>([]);
  const now = useNow(answers);
  if (items === undefined) return <Loading />;
  const card = cards[answers.length];
  const total = cards.length;
  const header = (
    <ProgressHeader
      backLabel="Back to Vocabulary"
      onBack={onDone}
      label={card ? label : summary}
      current={card ? answers.length + 1 : total}
      total={total}
    />
  );
  if (!card)
    return (
      <>
        <div
          className={styles.complete}
          style={toneVariables(statusTone.mastered)}
        >
          {header}
        </div>
        <LearnSummary
          learned={cards.slice(0, answers.length).map((card, i) => {
            const known = answers[i] === true;
            const next = decide(NEW_STATE, known, now);
            return { card, known, when: comesBack(next, now) };
          })}
          onDone={onDone}
        />
      </>
    );
  const item = items.find((i) => i.itemKey === card.id);
  const state: SrsState = item ?? NEW_STATE;
  const add = (known: boolean) => {
    const now = new Date();
    const next = decide(state, known, now);
    void putReviews([
      { ...next, kind: "word", itemKey: card.id, level: card.level },
    ]);
    setAnswers([...answers, known]);
    scrollTo(0, 0);
  };
  return (
    <>
      {header}
      {/* A new card starts closed and silent. */}
      <WordCard key={card.id} card={card} />
      <Footer
        key={`footer ${card.id}`}
        state={state}
        last={answers.length === total - 1}
        onDecide={add}
        onDone={onDone}
      />
    </>
  );
}

export function Learn() {
  const level = useProfile()?.hskLevel;
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { key } = useLocation();
  // Back to where the learner was, unless the app was opened here.
  // In its place, or the browser's Back would show the card again.
  const leave = () =>
    void (key === "default"
      ? navigate("/vocabulary", { replace: true })
      : navigate(-1));
  const id = params.get("word");

  return (
    <SectionBackground section="vocabulary">
      {level ? (
        <WithCards level={level}>
          {(cards) => {
            const card = cards.find((c) => c.id === id);
            // A word of a level above, or an address that names none.
            return card ? (
              <Deck
                key={card.id}
                cards={[card]}
                label={`${byId(card.level).label} WORD CARD`}
                summary={`${byId(level).label} SUMMARY`}
                onDone={leave}
              />
            ) : (
              <Navigate to="/vocabulary" replace />
            );
          }}
        </WithCards>
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
