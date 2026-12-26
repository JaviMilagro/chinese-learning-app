// A practice session: Trace then Recall for each character, then the summary.
// The address holds its characters, its place and when it started, so that a
// reload goes on; nothing is handed over in the browser's storage.

import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import {
  putReviews,
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import { prefetchClips } from "../../lib/audio";
import type { CharacterCard } from "../../lib/content-types";
import { byId } from "../../lib/levels";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { NOT_RECALLED, NOT_TRACED, review, skipsTrace } from "./attempt";
import { cards } from "./cards";
import styles from "./practise.module.css";
import { Recall } from "./Recall";
import { Summary, type Rated, type Seen } from "./Summary";
import { Trace } from "./Trace";

function Character({
  card,
  item,
  level,
  at,
  total,
  onSeen,
  onNext,
  onFinish,
}: {
  card: CharacterCard;
  item: ReviewItem | undefined;
  level: number;
  at: number;
  total: number;
  onSeen: (seen: Seen) => void;
  onNext: () => void;
  onFinish: () => void;
}) {
  const leave = useLeave("/writing");
  // Told once, from the rows as they are when the character comes up.
  const [skipped] = useState(() => skipsTrace(item));
  const [stage, setStage] = useState(skipped ? "recall" : "trace");
  // Held here, so that going back to Trace starts no count again.
  const [traced, setTraced] = useState(NOT_TRACED);
  const [recalled, setRecalled] = useState(NOT_RECALLED);
  const go = (to: "trace" | "recall") => {
    setStage(to);
    scrollTo(0, 0);
  };
  const tracing = stage === "trace";
  const end = (gaveUp: boolean) => {
    const update = review(
      card,
      item,
      traced,
      { mistakes: recalled.mistakes, gaveUp },
      new Date(),
    );
    void putReviews([update]);
    const stored = {
      mistakes: recalled.mistakes,
      gaveUp,
      stored: update.lastRating,
      days: update.intervalDays,
    };
    setRecalled(stored);
    onSeen({ trace: skipped ? null : traced, recall: stored });
  };
  return (
    <>
      <ProgressHeader
        backLabel={tracing || skipped ? "Back to Writing" : "Back to Trace"}
        onBack={() => {
          if (tracing || skipped) leave();
          else go("trace");
        }}
        label={`${tracing ? "TRACE" : "FROM MEMORY"} · ${byId(level).label}`}
        current={at + 1}
        total={total}
        trailing={
          !tracing && (
            <button type="button" className={styles.finish} onClick={onFinish}>
              Finish
            </button>
          )
        }
      />
      {tracing ? (
        <Trace
          card={card}
          traced={traced}
          onTraced={setTraced}
          onNext={() => {
            go("recall");
          }}
          onSkip={onNext}
        />
      ) : (
        <Recall
          card={card}
          level={level}
          recalled={recalled}
          onRecalled={setRecalled}
          onEnd={end}
          next={at + 1 < total ? "Next character" : "Finish session"}
          onNext={onNext}
        />
      )}
    </>
  );
}

function Session({
  chosen,
  since,
  at,
  level,
  items,
  onMove,
}: {
  chosen: readonly CharacterCard[];
  since: string;
  at: number;
  level: number;
  items: readonly ReviewItem[];
  onMove: (to: number) => void;
}) {
  const leave = useLeave("/writing");
  const [seen, setSeen] = useState<ReadonlyMap<string, Seen>>(new Map());
  useEffect(() => {
    void prefetchClips(
      chosen.flatMap(({ audio }) => [audio.char, audio.sentence]),
    );
  }, [chosen]);
  const stored = new Map(items.map((item) => [item.itemKey, item]));
  // What this page wrote, and from the rows what was written before a reload.
  const rated = chosen.flatMap(({ char }): Rated[] => {
    const one = seen.get(char);
    if (one?.recall.stored)
      return [
        { char, rating: one.recall.stored, days: one.recall.days, seen: one },
      ];
    const item = stored.get(char);
    const { lastReviewedAt, lastRating } = item ?? {};
    if (!item || !lastReviewedAt || !lastRating) return [];
    return Date.parse(lastReviewedAt) >= Date.parse(since)
      ? [{ char, rating: lastRating, days: item.intervalDays }]
      : [];
  });
  const card = chosen[at];
  if (!card) {
    // Ended with nothing rated, there is nothing to sum up.
    if (rated.length === 0) return <Navigate to="/writing" replace />;
    return <Summary level={level} rated={rated} />;
  }
  return (
    <Character
      key={at}
      card={card}
      item={stored.get(card.char)}
      level={level}
      at={at}
      total={chosen.length}
      onSeen={(one) => {
        setSeen((old) => new Map(old).set(card.char, one));
      }}
      onNext={() => {
        onMove(at + 1);
      }}
      onFinish={() => {
        if (rated.length === 0) leave();
        else onMove(chosen.length);
      }}
    />
  );
}

export function Practise() {
  const [query, setQuery] = useSearchParams();
  const level = useProfile()?.hskLevel;
  const items = useReviewItems("character");
  const asked = query.get("chars") ?? "";
  const since = query.get("since");
  const at = Math.max(0, Math.trunc(Number(query.get("at"))) || 0);
  const [now] = useState(() => new Date().toISOString());
  // What has no card cannot be written; asked twice is practised once.
  const known = new Map(cards.map((card) => [card.char, card]));
  const chars = Array.from(new Set(Array.from(asked))).join("");
  const chosen = Array.from(chars).flatMap((char) => known.get(char) ?? []);
  const move = (to: number, start: string) => {
    setQuery(
      { chars, since: start, at: String(to) },
      // In its place, or the browser's Back would walk the characters.
      { replace: true },
    );
    scrollTo(0, 0);
  };
  if (chosen.length === 0) return <Navigate to="/writing" replace />;
  if (!since || Number.isNaN(Date.parse(since)))
    return (
      <Navigate
        to={{
          search: new URLSearchParams({
            chars,
            since: now,
            at: String(at),
          }).toString(),
        }}
        replace
      />
    );
  return (
    <SectionBackground section="writing">
      {level && items ? (
        <Session
          key={`${chars} ${since}`}
          chosen={chosen}
          since={since}
          at={at}
          level={level}
          items={items}
          onMove={(to) => {
            move(to, since);
          }}
        />
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
