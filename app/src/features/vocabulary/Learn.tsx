// Meeting words: the cards of a deck, then what was decided about each
// (docs/vocabulary.md 5.2). The address names the word.

import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import {
  putReviews,
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import { prefetchClips } from "../../lib/audio";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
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
import { useToast } from "../../ui/Toast";
import { Button } from "../../ui/Button";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { StatusTag } from "../../ui/StatusTag";
import { dailyWords } from "./daily";
import { LearnSummary } from "./LearnSummary";
import styles from "./learn.module.css";
import { reviewWords } from "./reviewRound";
import { savedItems, savedWords, toStudy } from "./savedList";
import { useLeave } from "../../ui/useLeave";
import { useNow } from "../../ui/useNow";
import { tapCounts } from "../../lib/once";
import { WithCards } from "./WithCards";
import { WordCard } from "./WordCard";

const SAVED_WORD = "SAVED WORD";

// docs/srs.md, Vocabulary Learn: what each button stores.
const decide = (state: SrsState, known: boolean, now: Date) =>
  known ? schedule(state, "easy", now) : addToReview(state, now);

// When a word comes back, told from `now`. Both buttons give it a due date.
const comesBack = (next: SrsState, now: Date) =>
  capitalize(formatDue(String(next.dueAt), now));

interface Answer {
  known: boolean;
  // What was stored.
  next: SrsState;
}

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
        <Button
          onClick={(clicks) => {
            // A second click would pass the next word unseen.
            if (tapCounts(clicks)) onDone();
          }}
        >
          Done
        </Button>
      </div>
    );
  const when = (known: boolean) => comesBack(decide(state, known, now), now);
  // The second click of a double tap would decide the next word unseen.
  const choose = (known: boolean) => (clicks: number) => {
    if (tapCounts(clicks)) onDecide(known);
  };
  return (
    <div className={styles.footer}>
      <Button variant="neutral" onClick={choose(true)}>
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
  const level = useProfile()?.hskLevel;
  const navigate = useNavigate();
  // What was decided about each card so far; null for one passed by.
  const [answers, setAnswers] = useState<readonly (Answer | null)[]>([]);
  const now = useNow(answers);
  const [toast, say] = useToast();
  if (items === undefined) return <Loading />;
  const card = cards[answers.length];
  const total = cards.length;
  const pass = () => {
    say(null);
    if (
      answers.length === total - 1 &&
      answers.every((answer) => answer === null)
    )
      onDone();
    else setAnswers([...answers, null]);
    scrollTo(0, 0);
  };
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
        <div style={toneVariables(statusTone.mastered)}>{header}</div>
        <LearnSummary
          learned={cards.slice(0, answers.length).flatMap((card, i) => {
            const answer = answers[i];
            if (!answer) return [];
            const when = comesBack(answer.next, now);
            return [{ card, known: answer.known, when }];
          })}
          onDone={onDone}
          onReview={
            level && reviewWords(items, level, cards, now).length > 0
              ? () =>
                  void navigate("/vocabulary/review", {
                    // In its place: Back leads where this session would.
                    replace: true,
                  })
              : undefined
          }
        />
      </>
    );
  const item = items.find((i) => i.itemKey === card.id);
  const state: SrsState = item ?? NEW_STATE;
  const add = (known: boolean) => {
    const now = new Date();
    const next = decide(state, known, now);
    // Nothing goes on saying "added" of a word that was not saved.
    putReviews([
      { ...next, kind: "word", itemKey: card.id, level: card.level },
    ]).catch(() => {
      say(null);
    });
    setAnswers([...answers, { known, next }]);
    // The last one is answered by the summary.
    if (answers.length < total - 1)
      say(
        `${card.word} (${card.pinyin}) ${known ? "marked known · checks back" : "added to review · returns"} ${comesBack(next, now).toLowerCase()}`,
      );
    else say(null);
    scrollTo(0, 0);
  };
  return (
    <>
      {header}
      {/* A new card starts closed and silent. */}
      <WordCard key={card.id} card={card} item={item} />
      {toast}
      <Footer
        key={`footer ${card.id}`}
        state={state}
        last={answers.length === total - 1}
        onDecide={add}
        onDone={pass}
      />
    </>
  );
}

// Words chosen once, when the rows are read: learning them does not change the
// deck. With none to choose, the screen they were chosen on.
function Chosen({
  choose,
  empty,
  ...deck
}: {
  choose: (items: readonly ReviewItem[]) => readonly Card[];
  empty: string;
  label: (words: number) => string;
  summary: string;
  onDone: () => void;
}) {
  const items = useReviewItems("word");
  const [cards, setCards] = useState<readonly Card[]>();
  useEffect(() => {
    void prefetchClips(
      (cards ?? []).flatMap(({ audio }) => [audio.word, audio.example]),
    );
  }, [cards]);
  if (items === undefined) return <Loading />;
  if (cards === undefined) {
    setCards(choose(items));
    return null;
  }
  if (cards.length === 0) return <Navigate to={empty} replace />;
  return <Deck {...deck} cards={cards} label={deck.label(cards.length)} />;
}

export function Learn() {
  const level = useProfile()?.hskLevel;
  const [params] = useSearchParams();
  const leave = useLeave("/vocabulary");
  // Without a word, the daily new words, or the saved deck.
  const id = params.get("word");
  const source = params.get("source");
  const saved = params.get("from") === "saved";
  const items = useReviewItems("word");

  const deck = (level: number, cards: readonly Card[]): ReactNode => {
    const name = byId(level).label;
    const summary = `${name} SUMMARY`;
    if (id === null)
      return saved ? (
        <Chosen
          key={`saved ${String(level)} ${String(source)}`}
          choose={(rows) => toStudy(savedWords(rows, level, cards, source))}
          empty="/vocabulary?tab=saved"
          label={(words) => (words > 1 ? `${SAVED_WORD}S` : SAVED_WORD)}
          summary={summary}
          onDone={leave}
        />
      ) : (
        <Chosen
          key={`daily ${String(level)}`}
          choose={(rows) => dailyWords(cards, level, rows, new Date()).words}
          // Every word of the level is started.
          empty="/vocabulary"
          label={() => `${name} NEW WORDS`}
          summary={summary}
          onDone={leave}
        />
      );
    if (saved && items === undefined) return <Loading />;
    // A saved word may be above the learner's level; no other may.
    const card = cards.find(
      (c) =>
        c.id === id &&
        (c.level <= level ||
          savedItems(items ?? [], level).some((i) => i.itemKey === id)),
    );
    if (!card) return <Navigate to="/vocabulary" replace />;
    return (
      <Deck
        key={card.id}
        cards={[card]}
        label={saved ? SAVED_WORD : `${byId(card.level).label} WORD CARD`}
        summary={summary}
        onDone={leave}
      />
    );
  };

  return (
    <SectionBackground section="vocabulary">
      {level ? (
        // A level changed elsewhere starts the session again, with its words.
        <WithCards key={level} level={saved ? CONTENT_MAX_LEVEL : level}>
          {(cards) => deck(level, cards)}
        </WithCards>
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
