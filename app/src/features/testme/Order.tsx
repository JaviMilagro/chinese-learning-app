// Word order: tiles tapped into a sentence (docs/test-me.md §5.6).

import type { TestItem } from "../../lib/content-types";
import { answerTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { isRight, type Answer } from "./quizRound";
import styles from "./quiz.module.css";

type Tile = { hanzi: string; pinyin: string };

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
  return (
    <>
      <div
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
          return (
            tile && (
              <button
                key={i}
                type="button"
                className={styles.tile}
                aria-label={`Remove ${tile.hanzi}`}
                aria-disabled={answered}
                onClick={(event) => {
                  if (!answered && event.detail < 2)
                    onPlace(placed.filter((other) => other !== i));
                }}
              >
                <Word tile={tile} pinyin={pinyin} />
              </button>
            )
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
          <div role="group" aria-label="Words" className={styles.pool}>
            {tiles.map((tile, i) => (
              <button
                key={i}
                type="button"
                className={styles.tile}
                aria-disabled={placed.includes(i)}
                onClick={(event) => {
                  if (!placed.includes(i) && event.detail < 2)
                    onPlace([...placed, i]);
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
                onPlace([]);
              }}
            >
              Clear
            </Button>
          )}
        </>
      )}
      <span role="status" className={styles.unseen}>
        {answered &&
          (right
            ? "Correct"
            : `Not right. The answer is ${item.answer.correctOrder?.join("") ?? ""}`)}
      </span>
    </>
  );
}
