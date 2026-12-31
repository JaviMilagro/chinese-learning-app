// What the games that are heard, Tones and Bubbles, share (docs/vocabulary.md
// 5.7): a word that cannot be heard is passed over, never judged.

import { useRef, useState, type ReactNode } from "react";
import { audioUrl } from "../../lib/audio";
import { AudioButton, ICONS } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { ItemLabel } from "./GameShell";
import styles from "./games.module.css";
import { RoundDone } from "./RoundDone";
import { useRound, useRounds, type RoundEnd } from "./useRound";

export const NO_SOUNDS = "Connect once to get the sounds.";

// The button of a clip on the answer's screen: it shows one that could not be
// played on its own.
export function Clip({
  word,
  failed,
}: {
  word: { word: string; pinyin: string; audio: string };
  failed: ReadonlySet<string>;
}) {
  const src = audioUrl(word.audio);
  return (
    <AudioButton
      key={String(failed.has(src))}
      src={src}
      label={`${word.word} ${word.pinyin}`}
      couldNot={failed.has(src)}
      compact
    />
  );
}

// Plays what was picked and what it was, one after the other.
export function HearBoth({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.both} onClick={onClick}>
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d={ICONS.speaker} />
      </svg>
      Hear both
    </button>
  );
}

// A round with the words passed over unanswered, because they could not be
// heard.
export function useHeardRound<T, P, A extends object = object>(
  items: readonly T[],
) {
  const round = useRound<T, P, A>(items);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  // Whether the word on the screen has been answered.
  const answer = useRef(false);
  return {
    ...round,
    skipped,
    heardAnswer: () => {
      answer.current = true;
    },
    // Leaves the word `id`, and gives all that were passed over. A retry
    // passed over was answered the first time.
    pass: (id: string, again: boolean) => {
      const passed =
        answer.current || again ? skipped : new Set([...skipped, id]);
      answer.current = false;
      setSkipped(passed);
      return passed;
    },
  };
}

// The next round, made when first asked for.
export type Prepared<P> = () => Promise<P>;

// The end of a round: a word passed over has no stamp.
export function HeardDone<P, W extends { id: string; word: string }>({
  words,
  skipped,
  end,
  onAgain,
  onLeave,
  summary,
}: {
  words: readonly W[];
  // What stands in place of the stamps, of the words not passed over.
  summary?: (words: readonly W[]) => ReactNode;
  skipped: ReadonlySet<string>;
  end: RoundEnd<Prepared<P>>;
  onAgain: (next: Prepared<P>) => void;
  onLeave: () => void;
}) {
  const { next } = end;
  const played = words.filter((word) => !skipped.has(word.id));
  return (
    <RoundDone
      stamps={played}
      summary={summary?.(played)}
      next={end.line}
      onAgain={
        next &&
        (() => {
          onAgain(next);
        })
      }
      onDone={onLeave}
    />
  );
}

// The rounds of a game that is heard. Each is made once, when its turn comes:
// what it stores does not change it.
export function HeardRounds<M, P extends { words: readonly unknown[] }>({
  title,
  memory,
  prepare,
  onLeave,
  children,
}: {
  title: string;
  memory: M;
  prepare: (from: M) => Promise<P>;
  onLeave: () => void;
  children: (
    round: P,
    turns: {
      n: number;
      // Makes the next round, so that its clips are fetched while this one's
      // end is read.
      onEnd: (after: M) => Prepared<P>;
      onAgain: (next: Prepared<P>) => void;
    },
  ) => ReactNode;
}) {
  // One reading of a round, made when first asked for.
  const make = (from: M): Prepared<P> => {
    let made: Promise<P> | undefined;
    return () => (made ??= prepare(from));
  };
  const [round, setNext] = useRounds(() => make(memory));
  const read = useLoaded(round.value);
  return (
    <WhenRead value={read} failure="The game could not be loaded.">
      {(prepared) =>
        prepared.words.length > 0 ? (
          children(prepared, {
            n: round.n,
            onEnd: (after) => {
              const next = make(after);
              // A failure is said when the round is asked for.
              next().catch(() => undefined);
              return next;
            },
            onAgain: (next) => {
              // One made ahead may ask for clips that cannot be had by now:
              // with no connection it is made again.
              setNext(navigator.onLine ? next : make(memory));
            },
          })
        ) : (
          <>
            <ItemLabel title={title}>{title}</ItemLabel>
            <EmptyState
              title="No sounds yet"
              action={<Button onClick={onLeave}>Back to Games</Button>}
            >
              {NO_SOUNDS}
            </EmptyState>
          </>
        )
      }
    </WhenRead>
  );
}
