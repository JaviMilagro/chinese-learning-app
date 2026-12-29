// A practice session: Trace then Recall for each character, then the summary.
// The address holds its characters and its place, and the history entry what the
// session has rated, so that a reload or Back and Forward go on and rate nothing
// twice. The address opened anew is a new session.

import { useEffect, useState } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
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
import { useNow } from "../../ui/useNow";
import { tapCounts } from "../../lib/once";
import { NOT_RECALLED, NOT_TRACED, review, skipsTrace } from "./attempt";
import { cards } from "./cards";
import styles from "./practise.module.css";
import { Recall } from "./Recall";
import { Summary, type Rated, type Seen } from "./Summary";
import { Trace } from "./Trace";

function Character({
  card,
  item,
  done,
  now,
  level,
  at,
  total,
  anyRated,
  onSeen,
  onNext,
  onFinish,
}: {
  card: CharacterCard;
  item: ReviewItem | undefined;
  // What this session has stored for it, before a reload too.
  done: Seen | undefined;
  now: Date;
  level: number;
  at: number;
  total: number;
  // Whether there is anything to sum up yet.
  anyRated: boolean;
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
  // Stored before a reload: a try here is practice.
  const kept = recalled.stored ? recalled : (done?.recall ?? recalled);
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
      dueAt: update.dueAt,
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
          if (!tapCounts(clicks)) return;
          if (tracing || skipped) leave();
          else go("trace");
        }}
        // A level's name does not break: "HSK" and its number stay together.
        label={`${tracing ? "TRACE" : "FROM MEMORY"} · ${byId(level).label.replace(" ", "\u00a0")}`}
        current={at + 1}
        total={total}
        trailing={
          !tracing && (
            // Its room is kept before there is anything to sum up, so that the
            // writing box does not move when it comes. Hidden so, it is out of
            // the tab order and is not read.
            <button
              type="button"
              className={styles.finish}
              style={anyRated ? undefined : { visibility: "hidden" }}
              onClick={onFinish}
            >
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
          now={now}
          onRecalled={setRecalled}
          onEnd={end}
          next={at + 1 < total ? "Next character" : "Finish session"}
          onNext={onNext}
        />
      )}
    </>
  );
}

// What the session has rated, by character: the state of its history entry.
type Done = Readonly<Record<string, Seen>>;

function Session({
  chars,
  chosen,
  at,
  level,
  items,
}: {
  chars: string;
  chosen: readonly CharacterCard[];
  at: number;
  level: number;
  items: readonly ReviewItem[];
}) {
  const navigate = useNavigate();
  const { state } = useLocation() as { state: { done?: Done } | null };
  const done = state?.done ?? {};
  const now = useNow(items);
  useEffect(() => {
    void prefetchClips(
      chosen.flatMap(({ audio }) => [audio.char, audio.sentence]),
    );
  }, [chosen]);
  // In this entry's place, or the browser's Back would walk the characters.
  const keep = (to: number, kept: Done) => {
    void navigate(
      { search: new URLSearchParams({ chars, at: String(to) }).toString() },
      { replace: true, state: { done: kept } },
    );
  };
  const move = (to: number) => {
    keep(to, done);
    scrollTo(0, 0);
  };
  const rated = chosen.flatMap(({ char }): Rated[] => {
    const seen = done[char];
    const { stored: rating, dueAt } = seen?.recall ?? {};
    return seen && rating && dueAt ? [{ char, rating, dueAt, seen }] : [];
  });
  const card = chosen[at];
  if (!card) {
    // Ended with nothing rated, there is nothing to sum up.
    if (rated.length === 0) return <Navigate to="/writing" replace />;
    return <Summary level={level} rated={rated} now={now} />;
  }
  return (
    <Character
      key={at}
      card={card}
      item={items.find((item) => item.itemKey === card.char)}
      done={done[card.char]}
      now={now}
      level={level}
      at={at}
      total={chosen.length}
      anyRated={rated.length > 0}
      onSeen={(seen) => {
        keep(at, { ...done, [card.char]: seen });
      }}
      onNext={() => {
        move(at + 1);
      }}
      onFinish={() => {
        move(chosen.length);
      }}
    />
  );
}

export function Practise() {
  const [query] = useSearchParams();
  const level = useProfile()?.hskLevel;
  const items = useReviewItems("character");
  const asked = query.get("chars") ?? "";
  const at = Math.max(0, Math.trunc(Number(query.get("at"))) || 0);
  // What has no card cannot be written; asked twice is practised once.
  const known = new Map(cards.map((card) => [card.char, card]));
  const chars = Array.from(new Set(Array.from(asked))).join("");
  const chosen = Array.from(chars).flatMap((char) => known.get(char) ?? []);
  if (chosen.length === 0) return <Navigate to="/writing" replace />;
  return (
    <SectionBackground section="writing">
      {level && items ? (
        <Session
          key={chars}
          chars={chars}
          chosen={chosen}
          at={at}
          level={level}
          items={items}
        />
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
