// A practice session: Trace then Recall for each character, then the summary.
// The address holds its characters, its place, when it started and when each was
// last reviewed by then, so that a reload goes on and knows what it has already
// rated; nothing is handed over in the browser's storage.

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
import type { Rating } from "../../lib/srs";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import {
  NOT_RECALLED,
  NOT_TRACED,
  ratedSince,
  review,
  skipsTrace,
} from "./attempt";
import { cards } from "./cards";
import styles from "./practise.module.css";
import { Recall } from "./Recall";
import { Summary, type Rated, type Seen } from "./Summary";
import { Trace } from "./Trace";

function Character({
  card,
  item,
  already,
  level,
  at,
  total,
  onSeen,
  onNext,
  onFinish,
}: {
  card: CharacterCard;
  item: ReviewItem | undefined;
  // What this session has stored for it, as the rows have it.
  already: { rating: Rating; days: number } | undefined;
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
  // Stored before a reload or by another tab: a try here is practice.
  const kept =
    recalled.stored || !already
      ? recalled
      : { ...recalled, stored: already.rating, days: already.days };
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
        onBack={(clicks) => {
          // The second tap of a double tap would leave the session.
          if (clicks > 1) return;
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
          recalled={kept}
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
  was,
  at,
  level,
  items,
  onMove,
}: {
  chosen: readonly CharacterCard[];
  since: string;
  // Each character's last review when the session started, in `chosen`'s order.
  was: readonly number[];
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
  const already = chosen.map(({ char }, i) =>
    ratedSince(stored.get(char), was[i] ?? 0, since),
  );
  const rated = chosen.flatMap(({ char }, i): Rated[] => {
    const one = seen.get(char);
    if (one?.recall.stored)
      return [
        { char, rating: one.recall.stored, days: one.recall.days, seen: one },
      ];
    const row = already[i];
    return row ? [{ char, ...row }] : [];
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
      already={already[at]}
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

// Gives the session its start: the time, and what each character's last review
// was by then. Every new session gets its own.
function Start({
  chosen,
  items,
  chars,
  at,
}: {
  chosen: readonly CharacterCard[];
  items: readonly ReviewItem[];
  chars: string;
  at: number;
}) {
  const [search] = useState(() => {
    const last = new Map(
      items.map((item) => [item.itemKey, item.lastReviewedAt]),
    );
    const was = chosen.map(({ char }) => {
      const time = Date.parse(last.get(char) ?? "");
      return Number.isNaN(time) ? "" : time.toString(36);
    });
    return new URLSearchParams({
      chars,
      since: new Date().toISOString(),
      was: was.join("."),
      at: String(at),
    }).toString();
  });
  return <Navigate to={{ search }} replace />;
}

export function Practise() {
  const [query, setQuery] = useSearchParams();
  const level = useProfile()?.hskLevel;
  const items = useReviewItems("character");
  const asked = query.get("chars") ?? "";
  const since = query.get("since");
  const at = Math.max(0, Math.trunc(Number(query.get("at"))) || 0);
  const was = query.get("was") ?? "";
  // What has no card cannot be written; asked twice is practised once.
  const known = new Map(cards.map((card) => [card.char, card]));
  const chars = Array.from(new Set(Array.from(asked))).join("");
  const chosen = Array.from(chars).flatMap((char) => known.get(char) ?? []);
  if (chosen.length === 0) return <Navigate to="/writing" replace />;
  const move = (to: number, start: string) => {
    setQuery(
      { chars, since: start, was, at: String(to) },
      // In its place, or the browser's Back would walk the characters.
      { replace: true },
    );
    scrollTo(0, 0);
  };
  const started = since !== null && !Number.isNaN(Date.parse(since));
  return (
    <SectionBackground section="writing">
      {!level || !items ? (
        <Loading />
      ) : !started ? (
        <Start chosen={chosen} items={items} chars={chars} at={at} />
      ) : (
        <Session
          key={`${chars} ${since}`}
          chosen={chosen}
          since={since}
          was={was.split(".").map((time) => parseInt(time, 36) || 0)}
          at={at}
          level={level}
          items={items}
          onMove={(to) => {
            move(to, since);
          }}
        />
      )}
    </SectionBackground>
  );
}
