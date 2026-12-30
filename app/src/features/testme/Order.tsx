// Word order: tiles tapped into a sentence (docs/test-me.md §5.6).

import { useEffect, useRef } from "react";
import type { TestItem } from "../../lib/content-types";
import { answerTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { tapCounts } from "../../lib/once";
import { isRight, type Answer } from "./quizRound";
import styles from "./quiz.module.css";

type Tile = NonNullable<TestItem["prompt"]["tiles"]>[number];

function Word({ tile, pinyin }: { tile: Tile; pinyin: boolean }) {
  return (
    <>
      {pinyin && <span className={styles.tilePinyin}>{tile.pinyin}</span>}{" "}
      <span lang="zh-CN">{tile.hanzi}</span>
    </>
  );
}

export function Order({
  item,
  placed,
  onPlace,
  answer,
}: {
  item: TestItem;
  // The tiles in the box, by their place in the question.
  placed: readonly number[];
  onPlace: (placed: readonly number[]) => void;
  // Undefined until answered.
  answer: Answer | undefined;
}) {
  const tiles = item.prompt.tiles ?? [];
  const answered = answer !== undefined;
  const right = answered && isRight(item, answer);
  const pinyin = item.showPinyin === "all" || answered;
  // "I'm not sure" shows the sentence itself.
  const shown = answer === null ? [] : placed;
  const box = useRef<HTMLDivElement>(null);
  const pool = useRef<HTMLDivElement>(null);
  // A tile that is placed, taken back or cleared goes from under the focus, so
  // the focus is sent on: to a word's place, or else to the sentence.
  const next = useRef<number | "sentence">(undefined);
  const touched = useRef(false);
  useEffect(() => {
    const to = next.current;
    next.current = undefined;
    if (to === "sentence") box.current?.focus();
    else if (to !== undefined)
      pool.current?.querySelectorAll("button")[to]?.focus();
  }, [placed]);
  const move = (tiles: readonly number[], to: number | "sentence") => {
    touched.current = true;
    next.current = to;
    onPlace(tiles);
  };
  const place = (i: number) => {
    const free = tiles
      .map((_, j) => j)
      .filter((j) => j !== i && !placed.includes(j));
    move([...placed, i], free.find((j) => j > i) ?? free[0] ?? "sentence");
  };
  return (
    <>
      <div
        ref={box}
        tabIndex={-1}
        role="group"
        aria-label="Your sentence"
        className={styles.sentenceBox}
        style={
          answered
            ? toneVariables(answerTone[right ? "correct" : "wrong"])
            : undefined
        }
        data-marked={answered || undefined}
      >
        {shown.length === 0 && (
          <span className={styles.hint}>
            {answered ? "No answer" : "Tap the words in order"}
          </span>
        )}
        {shown.map((i) => {
          const tile = tiles[i];
          if (!tile) return null;
          const word = <Word tile={tile} pinyin={pinyin} />;
          // A checked order is read, not changed.
          return answered ? (
            <span key={i} className={styles.tile}>
              {word}
            </span>
          ) : (
            <button
              key={i}
              type="button"
              className={styles.tile}
              aria-label={`Remove ${tile.hanzi}`}
              onClick={(event) => {
                // The next tile slides under the finger: another button.
                if (tapCounts(event.detail))
                  move(
                    placed.filter((other) => other !== i),
                    i,
                  );
              }}
            >
              {word}
            </button>
          );
        })}
      </div>
      {answered ? (
        !right && (
          <p className={styles.correct}>
            Correct order:{" "}
            <strong lang="zh-CN">{item.answer.correctOrder?.join("")}</strong>
          </p>
        )
      ) : (
        <>
          <div
            ref={pool}
            role="group"
            aria-label="Words"
            className={styles.pool}
          >
            {tiles.map((tile, i) => (
              <button
                key={i}
                type="button"
                className={styles.tile}
                aria-disabled={placed.includes(i)}
                onClick={(event) => {
                  if (
                    !placed.includes(i) &&
                    // While the question is untouched, a double tap on "Next"
                    // may have landed here. After that, tiles may be tapped
                    // quickly.
                    (touched.current
                      ? event.detail < 2
                      : tapCounts(event.detail))
                  )
                    place(i);
                }}
              >
                <Word tile={tile} pinyin={pinyin} />
              </button>
            ))}
          </div>
          {placed.length > 0 && (
            <Button
              variant="ghost"
              onClick={() => {
                move([], 0);
              }}
            >
              Clear
            </Button>
          )}
        </>
      )}
      <span role="status" className={styles.unseen}>
        {answered &&
          (right ? (
            "Correct"
          ) : (
            <>
              {answer !== null && "Not right. "}The answer is{" "}
              <span lang="zh-CN">{item.answer.correctOrder?.join("")}</span>
            </>
          ))}
      </span>
    </>
  );
}
