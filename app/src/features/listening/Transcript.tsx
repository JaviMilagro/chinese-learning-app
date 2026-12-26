// The text of a clip, hidden until asked for, one layer at a time
// (docs/listening.md §2).

import { useId, useRef } from "react";
import { TranscriptLine } from "../../ui/TranscriptLine";
import styles from "./clip.module.css";
import type { Clip } from "./clips";

// 0 hidden, 1 hanzi, 2 with pinyin, 3 with English (docs/listening.md §4.4).
export type Stage = 0 | 1 | 2 | 3;

const NEXT: Record<Stage, { to: Stage; label: string }> = {
  0: { to: 1, label: "Show Hanzi" },
  1: { to: 2, label: "Add Pinyin" },
  2: { to: 3, label: "Add English" },
  3: { to: 0, label: "Hide transcript" },
};

export function Transcript({
  lines,
  current,
  stage,
  locked,
  first,
  onStage,
}: {
  lines: Clip["lines"];
  // The line being heard.
  current: number;
  stage: Stage;
  // Exam conditions, before the plays finish.
  locked: boolean;
  // The learner has completed no clip yet.
  first: boolean;
  onStage: (stage: Stage) => void;
}) {
  const text = useId();
  const reveal = useRef<HTMLButtonElement>(null);
  return (
    <section className={styles.card}>
      {/* The same button stays at every stage, so the focus stays with it. */}
      <div className={stage === 0 ? styles.hidden : styles.shown}>
        {stage === 0 ? (
          <div className={styles.said}>
            <h2>{locked ? "Transcript locked" : "Transcript hidden"}</h2>
            <p>
              {locked
                ? "Unavailable until the plays finish."
                : "Listen once without reading, or reveal step by step."}
            </p>
            {first && !locked && (
              <p>When you are ready, try Exam conditions above.</p>
            )}
          </div>
        ) : (
          <div className={styles.head}>
            <h2>Transcript</h2>
            {stage < 3 && (
              <button
                type="button"
                className={styles.hide}
                aria-label="Hide transcript"
                onClick={() => {
                  // This button goes: the focus moves to the one that stays.
                  reveal.current?.focus();
                  onStage(0);
                }}
              >
                Hide
              </button>
            )}
          </div>
        )}
        {/* So that the keyboard reaches the lines and can scroll them: not
            every browser gives a box that scrolls the focus by itself. */}
        <ul
          id={text}
          className={styles.lines}
          tabIndex={stage > 0 ? 0 : undefined}
          aria-label={stage > 0 ? "Transcript" : undefined}
        >
          {stage > 0 &&
            lines.map((line, index) => (
              <TranscriptLine
                key={line.id}
                speaker={line.speaker}
                zh={line.zh}
                pinyin={stage >= 2 ? line.pinyin : undefined}
                english={stage >= 3 ? line.english : undefined}
                current={index === current}
              />
            ))}
        </ul>
        {!(stage === 0 && locked) && (
          <button
            ref={reveal}
            type="button"
            className={styles.reveal}
            aria-expanded={stage > 0}
            aria-controls={text}
            onClick={(event) => {
              // A double tap reveals one layer, not two.
              if (event.detail <= 1) onStage(NEXT[stage].to);
            }}
          >
            {NEXT[stage].label}
          </button>
        )}
      </div>
    </section>
  );
}
