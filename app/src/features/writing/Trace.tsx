// Tracing over the outline, stroke by stroke (docs/writing.md §5.1).

import { useState, type Dispatch, type SetStateAction } from "react";
import type { CharacterCard } from "../../lib/content-types";
import { audioUrl } from "../../lib/audio";
import { plural } from "../../lib/format";
import { Button } from "../../ui/Button";
import { Clips } from "../../ui/Clips";
import { useScreenHeading } from "../../ui/focus";
import { StrokeOrderStrip } from "../../ui/StrokeOrderStrip";
import { useHanziWriter } from "../../ui/useHanziWriter";
import { tapCounts } from "../../lib/once";
import { needsHelp, strokeOf, type Traced } from "./attempt";
import styles from "./practise.module.css";
import { WritingPad } from "./WritingPad";

const START = "Trace the pink strokes in order";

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
        text: strokeOf(stroke, writer.strokes?.length),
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
          <Clips src={audioUrl(audio.char)} label={`${card.char} ${pinyin}`} />
        )}
      </div>
      {writer.strokes && (
        <StrokeOrderStrip strokes={writer.strokes} done={done} />
      )}
      <WritingPad
        writer={writer}
        label="Trace the pink character"
        said={status}
        onSkip={onSkip}
      >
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
            if (tapCounts(clicks)) onNext();
          }}
        >
          Now from memory
        </Button>
      </WritingPad>
    </>
  );
}
