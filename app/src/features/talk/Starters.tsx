// Questions to talk about, one at a time, while 小雅 waits (docs/talk-to-me.md
// §4.2). Each types itself out, stands a moment and gives way to the next;
// where less motion is asked for, each stands whole.

import { useEffect, useState } from "react";
import styles from "./live.module.css";
import type { Starter } from "./topics";

const TYPED_MS = 75;
const HELD_MS = 3000;
const STILL_MS = 3500;
const STILL = "(prefers-reduced-motion: reduce)";

function useStill() {
  const [still, setStill] = useState(() => window.matchMedia(STILL).matches);
  useEffect(() => {
    const query = window.matchMedia(STILL);
    const changed = () => {
      setStill(query.matches);
    };
    query.addEventListener("change", changed);
    return () => {
      query.removeEventListener("change", changed);
    };
  }, []);
  return still;
}

export function Starters({
  starters,
  withPinyin,
  onPick,
}: {
  starters: readonly Starter[];
  withPinyin: boolean;
  onPick: (question: string) => void;
}) {
  const still = useStill();
  const [at, setAt] = useState({ starter: 0, typed: 1 });
  const starter = starters[at.starter % starters.length];
  const letters = Array.from(starter?.hanzi ?? "");
  const whole = still || at.typed >= letters.length;
  useEffect(() => {
    const wait = still ? STILL_MS : whole ? HELD_MS : TYPED_MS;
    const timer = window.setTimeout(() => {
      setAt(({ starter, typed }) =>
        whole
          ? { starter: starter + 1, typed: 1 }
          : { starter, typed: typed + 1 },
      );
    }, wait);
    return () => {
      window.clearTimeout(timer);
    };
  }, [at, still, whole]);
  if (!starter) return null;
  return (
    <div className={styles.starters}>
      <span>Or talk about…</span>
      <button
        type="button"
        className={styles.starter}
        aria-label={`Talk about: ${starter.english} — ${starter.hanzi} (${starter.pinyin})`}
        onClick={() => {
          onPick(starter.hanzi);
        }}
      >
        <span aria-hidden="true">
          <span lang="zh-CN" className={styles.question}>
            {whole ? starter.hanzi : letters.slice(0, at.typed).join("")}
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
        </span>
      </button>
    </div>
  );
}
