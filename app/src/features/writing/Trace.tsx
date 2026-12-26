// Tracing over the outline, stroke by stroke (docs/writing.md §5.1).

import { useState, type Dispatch, type SetStateAction } from "react";
import type { CharacterCard } from "../../lib/content-types";
import { audioUrl } from "../../lib/audio";
import { plural } from "../../lib/format";
import { AudioButton } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import { HanziWriterBox } from "../../ui/HanziWriterBox";
import { useHanziWriter } from "../../ui/useHanziWriter";
import { needsHelp, type Traced } from "./attempt";
import styles from "./practise.module.css";

const START = "Trace the pink strokes in order";

// The strokes in order, each step adding one.
function Strip({
  strokes,
  done,
}: {
  strokes: readonly string[];
  done: number;
}) {
  const n = strokes.length;
  const columns = Math.min(8, n > 8 ? Math.ceil(n / 2) : Math.max(5, n));
  return (
    <div
      className={styles.strip}
      style={{ gridTemplateColumns: `repeat(${String(columns)}, 1fr)` }}
      role="img"
      aria-label={`Stroke order, step by step: ${plural(n, "stroke")}`}
    >
      {strokes.map((_, step) => (
        <span
          key={step}
          className={styles.step}
          data-state={step < done ? "done" : step === done ? "next" : "to come"}
        >
          {/* The data's own space: upwards from a baseline at 900. */}
          <svg viewBox="0 0 1024 1024">
            <g transform="translate(0 900) scale(1 -1)">
              {strokes.slice(0, step + 1).map((d, i) => (
                <path key={i} d={d} data-new={i === step} />
              ))}
            </g>
          </svg>
          {step + 1}
        </span>
      ))}
    </div>
  );
}

export function Trace({
  card,
  traced,
  onTraced,
  onNext,
  onSkip,
}: {
  card: CharacterCard;
  traced: Traced;
  onTraced: Dispatch<SetStateAction<Traced>>;
  onNext: () => void;
  onSkip: () => void;
}) {
  const heading = useScreenHeading("Trace the character");
  const [done, setDone] = useState(0);
  const [status, setStatus] = useState({ text: START, ok: true });
  const writer = useHanziWriter(card.char, {
    mode: "trace",
    onCorrect: (stroke) => {
      setDone(stroke + 1);
      setStatus({
        text: `Stroke ${String(stroke + 1)} of ${String(writer.strokes?.length)}`,
        ok: true,
      });
      onTraced((t) => ({ ...t, drew: true }));
    },
    onMistake: (stroke, hinted) => {
      setStatus({
        text: `Stroke ${String(stroke + 1)}: check the order and direction`,
        ok: false,
      });
      onTraced((t) => ({
        ...t,
        drew: true,
        mistakes: t.mistakes + 1,
        hinted:
          hinted && !t.hinted.includes(stroke)
            ? [...t.hinted, stroke]
            : t.hinted,
      }));
    },
    onComplete: () => {
      const count = plural(traced.mistakes, "mistake");
      setStatus({
        text: needsHelp(traced)
          ? `Done · Trace help recorded (${count})`
          : traced.mistakes
            ? `Nice! ${count}`
            : "Clean trace! Ready for Recall",
        ok: true,
      });
    },
  });
  const again = (text: string) => {
    setDone(0);
    setStatus({ text, ok: true });
  };
  const { pinyin, meaning, exampleWord, audio } = card;
  return (
    <>
      <div className={styles.about}>
        <h1 ref={heading} tabIndex={-1} className={styles.kicker}>
          Trace the character
        </h1>
        <p className={styles.meaning}>{meaning}</p>
        <p className={styles.sound}>
          {pinyin} · as in <span lang="zh-CN">{exampleWord.word}</span> (
          {exampleWord.pinyin})
        </p>
        {audio.char && (
          <div className={styles.listen}>
            <AudioButton
              src={audioUrl(audio.char)}
              label={`${card.char} ${pinyin}`}
            />
            <AudioButton
              slow
              src={audioUrl(audio.char)}
              label={`${card.char} ${pinyin}`}
            />
          </div>
        )}
      </div>
      {writer.strokes && <Strip strokes={writer.strokes} done={done} />}
      <HanziWriterBox writer={writer} label="Trace the pink character" />
      <p className={styles.status} data-ok={status.ok} role="status">
        {status.text}
      </p>
      {writer.state === "failed" ? (
        <Button onClick={onSkip}>Skip character</Button>
      ) : (
        <>
          <div className={styles.pair}>
            <Button
              variant="neutral"
              onClick={() => {
                // Watching before the first stroke costs nothing.
                if (traced.drew)
                  onTraced((t) => ({ ...t, animatedAfterStart: true }));
                again("Watch the stroke order…");
                writer.animate();
              }}
            >
              Show stroke order
            </Button>
            <Button
              variant="neutral"
              onClick={() => {
                again(START);
                writer.restart();
              }}
            >
              Try again
            </Button>
          </div>
          <Button
            onClick={(clicks) => {
              if (clicks < 2) onNext();
            }}
          >
            Now from memory
          </Button>
        </>
      )}
    </>
  );
}
