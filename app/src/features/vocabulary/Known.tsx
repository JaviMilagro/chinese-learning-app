// "Words I know" (docs/vocabulary.md 5.1): the level's words not started, ten
// to a screen. The learner taps those they do not know; the button takes the
// others as mastered. No meaning shows on a word that is not tapped.

import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router";
import {
  confirmKnown,
  storeKnown,
  undoKnown,
  useProfile,
  useReviewItems,
  useWordsMemory,
  type ReviewItem,
} from "../../data/functions";
import { SCREEN, wordsToAsk, type WordsMemory } from "../../lib/known";
import { byId } from "../../lib/levels";
import { once, tapCounts } from "../../lib/once";
import { levelProgress } from "../../lib/progress";
import { KNOWN_FROM, KNOWN_TO } from "../../lib/srs";
import { statusTone, toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { ItemLabel } from "./GameShell";
import styles from "./known.module.css";
import { LevelBar } from "./LevelBar";
import { WithCards } from "./WithCards";

// What this visit has confirmed with the button, which the header and the last
// screen count.
interface Tally {
  known: number;
  unknown: number;
}

const tallyOf = (memory: WordsMemory, level: number): Tally => {
  const pending = memory.pending?.level === level ? memory.pending : null;
  return {
    known: pending?.known.length ?? 0,
    unknown: pending?.unknown.length ?? 0,
  };
};

function Tile({
  card,
  unknown,
  pinyin,
  onTap,
}: {
  card: Card;
  unknown: boolean;
  pinyin: boolean;
  onTap: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.tile}
      style={unknown ? toneVariables(statusTone.due) : undefined}
      aria-pressed={unknown}
      onClick={(event) => {
        // A double tap is one tap, or it would take the word back. Another
        // word tapped right after counts.
        if (tapCounts(event.detail, event.currentTarget)) onTap();
      }}
    >
      <span lang="zh-CN" className={styles.word}>
        {card.word}
      </span>
      {pinyin && <span className={styles.pinyin}>{card.pinyin}</span>}
      {unknown && (
        <span className={styles.meaning}>
          <span aria-hidden="true">✕ </span>
          {card.gloss}
          <span className={styles.unseen}>, not known</span>
        </span>
      )}
    </button>
  );
}

function AllChecked({
  level,
  cards,
  items,
  memory,
  tally,
  onDone,
}: {
  level: number;
  cards: readonly Card[];
  items: readonly ReviewItem[];
  memory: WordsMemory;
  tally: Tally;
  onDone: () => void;
}) {
  const heading = useScreenHeading("All checked");
  const counts = levelProgress(cards, level, items);
  // The last screen waits to be stored and counts already.
  const waiting = memory.pending?.known.length ?? 0;
  const { known, unknown } = tally;
  return (
    <div className={styles.end}>
      <h1 ref={heading} tabIndex={-1} className={styles.title}>
        All checked
      </h1>
      <p>
        <strong>{known}</strong> more {known === 1 ? "word" : "words"} mastered.
        {unknown > 0 && (
          <>
            <br />
            <strong>{unknown}</strong> {unknown === 1 ? "stays" : "stay"} new.
            You’ll find {unknown === 1 ? "it" : "them"} in Today’s new words.
          </>
        )}
      </p>
      {known > 0 && (
        <p className={styles.note}>
          {known === 1 ? "It" : `Each of the ${String(known)}`} comes back once
          in Review, in {Math.floor(KNOWN_FROM / 7)} to{" "}
          {Math.ceil(KNOWN_TO / 7)} weeks.
        </p>
      )}
      <LevelBar
        level={level}
        {...counts}
        mastered={counts.mastered + waiting}
      />
      <div className={styles.foot}>
        <Button onClick={once(onDone)}>Done</Button>
      </div>
    </div>
  );
}

function Session({
  level,
  cards,
  items,
  memory,
  onLeave,
}: {
  level: number;
  cards: readonly Card[];
  items: readonly ReviewItem[];
  memory: WordsMemory;
  onLeave: () => void;
}) {
  // The words on the screen, chosen once, and those tapped. Undefined until
  // chosen.
  const [screen, setScreen] = useState<readonly Card[]>();
  const [tapped, setTapped] = useState<ReadonlySet<string>>(new Set());
  const [tally, setTally] = useState(() => tallyOf(memory, level));
  // Counts the screens shown, so that each new one is said.
  const [turn, setTurn] = useState(0);
  // While a button's work is under way.
  const busy = useRef(false);

  // Whatever way the learner leaves, the confirmed screen is stored.
  useEffect(
    () => () => {
      void storeKnown().catch(() => undefined);
    },
    [],
  );

  const toAsk = wordsToAsk(cards, level, items, memory);
  if (screen === undefined) {
    setScreen(toAsk.slice(0, SCREEN));
    return null;
  }

  const confirmed = tally.known + tally.unknown;
  const pending = memory.pending?.level === level ? memory.pending : null;
  // Those not confirmed yet, the ones on the screen among them.
  const left = toAsk.filter((card) => !screen.includes(card)).length;
  const total = confirmed + screen.length + left;
  if (total === 0) return <Navigate to="/vocabulary" replace />;

  const show = (next: readonly Card[] | undefined, unknown: Set<string>) => {
    setScreen(next);
    setTapped(unknown);
    setTurn((n) => n + 1);
    scrollTo(0, 0);
  };
  const run = (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    // A failure is said by the app, and the screen stays.
    work()
      .catch(() => undefined)
      .finally(() => {
        busy.current = false;
      });
  };
  const confirm = () => {
    run(async () => {
      const unknown = screen.filter((card) => tapped.has(card.id)).length;
      await confirmKnown(level, screen, tapped);
      setTally({
        known: tally.known + screen.length - unknown,
        unknown: tally.unknown + unknown,
      });
      show(undefined, new Set());
    });
  };
  const undo = () => {
    if (!pending) return;
    const ids = new Set([
      ...pending.known.map((word) => word.id),
      ...pending.unknown,
    ]);
    run(async () => {
      await undoKnown();
      setTally({
        known: Math.max(0, tally.known - pending.known.length),
        unknown: Math.max(0, tally.unknown - pending.unknown.length),
      });
      show(
        cards
          .filter((card) => ids.has(card.id))
          .sort((a, b) => a.rank - b.rank),
        new Set(pending.unknown),
      );
    });
  };

  const done = screen.length === 0;
  const count = done
    ? undefined
    : `${String(confirmed + 1)}–${String(confirmed + screen.length)} of ${String(total)}`;
  const mastered = screen.filter((card) => !tapped.has(card.id)).length;
  const label = `WORDS I KNOW · ${byId(level).label}`;
  return (
    <>
      <ProgressHeader
        backLabel="Back to Vocabulary"
        onBack={onLeave}
        label={label}
        current={confirmed}
        total={total}
        {...(count && { count })}
      />
      {done ? (
        <AllChecked
          level={level}
          cards={cards}
          items={items}
          memory={memory}
          tally={tally}
          onDone={onLeave}
        />
      ) : (
        <>
          <ItemLabel key={turn} title="Words I know">
            {`Words I know, ${byId(level).label}: words ${String(count)}`}
          </ItemLabel>
          <p className={styles.ask}>
            Tap the words you <strong>don’t</strong> know.
            <br />
            The rest count as mastered.
          </p>
          <div role="group" aria-label="Words" className={styles.tiles}>
            {screen.map((card) => (
              <Tile
                key={card.id}
                card={card}
                unknown={tapped.has(card.id)}
                // The exam of HSK 3 has no pinyin before an answer.
                pinyin={level < 3}
                onTap={() => {
                  const next = new Set(tapped);
                  if (!next.delete(card.id)) next.add(card.id);
                  setTapped(next);
                }}
              />
            ))}
          </div>
        </>
      )}
      <div className={styles.foot}>
        {!done && (
          <>
            <p role="status" className={styles.note}>
              {mastered} will count as mastered
            </p>
            <Button
              onClick={(clicks) => {
                if (tapCounts(clicks)) confirm();
              }}
            >
              {left > 0 ? "Next 10" : "Finish"}
            </Button>
          </>
        )}
        {pending && (
          <button
            type="button"
            className={styles.undo}
            onClick={(event) => {
              if (tapCounts(event.detail)) undo();
            }}
          >
            Undo last {pending.known.length + pending.unknown.length}
          </button>
        )}
      </div>
    </>
  );
}

export function Known() {
  const level = useProfile()?.hskLevel;
  const items = useReviewItems("word");
  const memory = useWordsMemory();
  const leave = useLeave("/vocabulary");

  return (
    <SectionBackground section="vocabulary">
      {level && items && memory ? (
        <WithCards key={level} level={level}>
          {(cards) => (
            <Session
              level={level}
              cards={cards}
              items={items}
              memory={memory}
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
