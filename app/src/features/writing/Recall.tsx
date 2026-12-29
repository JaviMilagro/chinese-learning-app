// Writing the character from memory into its sentence (docs/writing.md §5).

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { audioUrl } from "../../lib/audio";
import type { CharacterCard } from "../../lib/content-types";
import { plural } from "../../lib/format";
import { formatDue } from "../../lib/srs";
import { Button } from "../../ui/Button";
import { Clips } from "../../ui/Clips";
import { Disclosure } from "../../ui/Disclosure";
import { useScreenHeading } from "../../ui/focus";
import { useHanziWriter } from "../../ui/useHanziWriter";
import { tapCounts } from "../../lib/once";
import { aroundTheGaps, strokeOf, type Recalled } from "./attempt";
import styles from "./practise.module.css";
import { WritingPad } from "./WritingPad";

const START = "Write the missing character, no hints";

function Sentence({
  card,
  level,
  shown,
}: {
  card: CharacterCard;
  level: number;
  shown: boolean;
}) {
  const { char, pinyin, recall } = card;
  const gap = (
    <span
      className={styles.gap}
      data-shown={shown}
      role="img"
      aria-label={shown ? char : "missing character"}
    >
      {shown ? char : ""}
    </span>
  );
  const part = (text: string, above: string) => (
    <span className={styles.part}>
      {/* HSK 3 prints pinyin above the gap alone, as its exam does. */}
      {level <= 2 && <span className={styles.above}>{above}</span>}
      <span lang="zh-CN">
        {aroundTheGaps(text, char).map((piece, i) => (
          <span key={i}>
            {i > 0 && gap}
            {piece}
          </span>
        ))}
      </span>
    </span>
  );
  return (
    <p className={styles.sentence}>
      {recall.before && part(recall.before, recall.pinyinBefore)}
      <span className={styles.part}>
        <span className={styles.above}>{pinyin}</span>
        {gap}
      </span>
      {recall.after && part(recall.after, recall.pinyinAfter)}
    </p>
  );
}

export function Recall({
  card,
  level,
  recalled,
  now,
  onRecalled,
  onEnd,
  next,
  onNext,
}: {
  card: CharacterCard;
  level: number;
  recalled: Recalled;
  now: Date;
  onRecalled: Dispatch<SetStateAction<Recalled>>;
  // The first time it is written or given up: what comes of it is stored.
  onEnd: (gaveUp: boolean) => void;
  // What the button that leaves this character says.
  next: string;
  onNext: () => void;
}) {
  const heading = useScreenHeading("Write the missing character");
  const [phase, setPhase] = useState<"writing" | "written" | "revealed">(
    "writing",
  );
  const [status, setStatus] = useState({ text: START, ok: true });
  // The wrong strokes of this try alone, and whether it is practice: the
  // rating was already stored when it ended.
  const [tried, setTried] = useState(0);
  const [practice, setPractice] = useState(false);
  // "I don't remember" disables itself: the focus goes on to what is next.
  const onward = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (phase === "revealed") onward.current?.focus();
  }, [phase]);
  const writer = useHanziWriter(card.char, {
    mode: "recall",
    onCorrect: (stroke) => {
      setStatus({
        text: strokeOf(stroke, writer.strokes?.length),
        ok: true,
      });
    },
    onMistake: () => {
      setTried(tried + 1);
      // Once stored, the count that was rated stands.
      if (!recalled.stored)
        onRecalled((r) => ({ ...r, mistakes: r.mistakes + 1 }));
      const mistakes = recalled.stored ? tried + 1 : recalled.mistakes + 1;
      setStatus({
        text: `Not that stroke · mistakes: ${String(mistakes)}`,
        ok: false,
      });
    },
    onComplete: () => {
      setPhase("written");
      setPractice(recalled.stored !== null);
      if (!recalled.stored) onEnd(false);
    },
  });
  const { char, pinyin, meaning, recall, audio } = card;
  const due = recalled.dueAt ? formatDue(recalled.dueAt, now) : "";
  const written = () => {
    const count = plural(recalled.mistakes, "mistake");
    if (practice) {
      if (recalled.gaveUp) return `Good practice · still comes back ${due}`;
      return tried
        ? `${plural(tried, "mistake")} · still comes back ${due}`
        : "Perfect from memory!";
    }
    if (recalled.stored === "easy") return "Perfect from memory!";
    if (recalled.stored !== "good") return `${count} · comes back ${due}`;
    return recalled.mistakes
      ? `${count} · nice recall`
      : `Written from memory · comes back ${due}`;
  };
  const said =
    phase === "written"
      ? {
          text: written(),
          ok: practice
            ? tried === 0
            : recalled.stored === "easy" || recalled.stored === "good",
        }
      : phase === "revealed"
        ? {
            text: `Here it is (${char} · ${pinyin}). Comes back ${due}`,
            ok: false,
          }
        : status;
  return (
    <>
      <div className={styles.about}>
        <h1 ref={heading} tabIndex={-1} className={styles.kicker}>
          Write the missing character
        </h1>
        <Sentence card={card} level={level} shown={phase !== "writing"} />
        {audio.sentence && (
          <Clips src={audioUrl(audio.sentence)} label="the sentence" />
        )}
        <Disclosure label="Meaning hint" plain>
          <p>
            <strong>{meaning}</strong> · {pinyin} (as in{" "}
            {card.exampleWord.pinyin}) — “{recall.english}”
          </p>
        </Disclosure>
      </div>
      <WritingPad
        writer={writer}
        label="Write the character from memory"
        said={said}
        onSkip={onNext}
      >
        {phase !== "writing" && (
          <p className={styles.back}>
            Next review of <span lang="zh-CN">{char}</span> ({pinyin} ·{" "}
            {meaning}
            ): <strong>{due}</strong>
          </p>
        )}
        <div className={styles.pair}>
          <Button
            variant="neutral"
            disabled={phase !== "writing" || writer.state !== "ready"}
            onClick={(clicks) => {
              if (!tapCounts(clicks)) return;
              writer.reveal();
              setPhase("revealed");
              setPractice(recalled.stored !== null);
              if (!recalled.stored) onEnd(true);
            }}
          >
            I don’t remember
          </Button>
          <Button
            variant="neutral"
            onClick={() => {
              writer.restart();
              setPhase("writing");
              setTried(0);
              setStatus({
                text:
                  !recalled.stored && recalled.mistakes
                    ? `Try again · total mistakes: ${String(recalled.mistakes)}`
                    : START,
                ok: true,
              });
            }}
          >
            Start over
          </Button>
        </div>
        <Button
          ref={onward}
          disabled={!recalled.stored}
          onClick={(clicks) => {
            if (tapCounts(clicks)) onNext();
          }}
        >
          {next}
        </Button>
      </WritingPad>
    </>
  );
}
