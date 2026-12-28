// Questions to talk about, one at a time, while 小雅 waits (docs/talk-to-me.md
// §4.2). Each types itself out, stands a moment and gives way to the next;
// where less motion is asked for, each stands whole.

import { useEffect, useState } from "react";
import { useReducedMotion } from "../../ui/reducedMotion";
import styles from "./live.module.css";
import type { Starter } from "./topics";

const TYPED_MS = 75;
const HELD_MS = 3000;
const STILL_MS = 3500;

// A starter as it stands in its place, the question typed as far as `shown`.
function Words({
  starter,
  shown,
  whole,
  withPinyin,
}: {
  starter: Starter;
  shown: string;
  whole: boolean;
  withPinyin: boolean;
}) {
  return (
    <>
      <span lang="zh-CN" className={styles.question}>
        {shown}
      </span>
      {whole && (
        <>
          {withPinyin && (
            <span lang="zh-Latn" className={styles.sound}>
              {starter.pinyin}
            </span>
          )}
          <span className={styles.gloss}>{starter.english}</span>
        </>
      )}
    </>
  );
}

export function Starters({
  starters,
  at,
  onNext,
  held,
  withPinyin,
  onPick,
  className,
}: {
  starters: readonly Starter[];
  // Which one stands, counted on and on: the order goes round, and goes on
  // where it was after the starters have been away.
  at: number;
  onNext: () => void;
  // The one that stands was tapped and not sent: it stays, to be tapped again.
  held: boolean;
  withPinyin: boolean;
  onPick: (question: string) => void;
  className: string;
}) {
  const still = useReducedMotion();
  const [typing, setTyping] = useState({ of: at, typed: 1 });
  const typed = typing.of === at ? typing.typed : 1;
  const starter = starters[at % starters.length];
  const letters = Array.from(starter?.hanzi ?? "");
  const whole = still || held || typed >= letters.length;
  useEffect(() => {
    if (held) return;
    const wait = still ? STILL_MS : whole ? HELD_MS : TYPED_MS;
    const timer = window.setTimeout(() => {
      if (whole) onNext();
      else setTyping({ of: at, typed: typed + 1 });
    }, wait);
    return () => {
      window.clearTimeout(timer);
    };
  }, [at, typed, still, held, whole, onNext]);
  if (!starter) return null;
  return (
    <div className={`${String(styles.starters)} ${className}`}>
      <span>Or talk about…</span>
      <div className={styles.place}>
        {/* Unseen, each whole: the place is as high as the longest. */}
        {starters.map((each) => (
          <div key={each.hanzi} aria-hidden="true" className={styles.sizer}>
            <Words
              starter={each}
              shown={each.hanzi}
              whole
              withPinyin={withPinyin}
            />
          </div>
        ))}
        <button
          type="button"
          className={styles.starter}
          aria-label={`Talk about: ${starter.english} — ${starter.hanzi} (${starter.pinyin})`}
          onClick={() => {
            onPick(starter.hanzi);
          }}
        >
          <span aria-hidden="true">
            <Words
              starter={starter}
              shown={whole ? starter.hanzi : letters.slice(0, typed).join("")}
              whole={whole}
              withPinyin={withPinyin}
            />
          </span>
        </button>
      </div>
    </div>
  );
}
