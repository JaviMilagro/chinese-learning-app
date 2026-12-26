// The character drawn from its pinyin (docs/test-me.md §3.2, `write_char_pinyin`,
// marked as on paper): right when every stroke is drawn with at most two wrong
// ones since the last clear.

import { useEffect, useState } from "react";
import { Button } from "../../ui/Button";
import { HanziWriterBox } from "../../ui/HanziWriterBox";
import { useHanziWriter } from "../../ui/useHanziWriter";
import styles from "./quiz.module.css";

const ALLOWED = 2;

export function WriteChar({
  target,
  answered,
  onAnswer,
}: {
  target: string;
  answered: boolean;
  // The character once it is drawn well enough, else nothing of it.
  onAnswer: (answer: string) => void;
}) {
  const [wrong, setWrong] = useState(0);
  const writer = useHanziWriter(target, {
    mode: "recall",
    onMistake: () => {
      setWrong((n) => n + 1);
    },
    onComplete: () => {
      onAnswer(wrong <= ALLOWED ? target : "");
    },
  });
  // Once answered the character stands there, drawn or not, and after a reload.
  const { state, reveal } = writer;
  const shown = answered && state === "ready";
  useEffect(() => {
    if (shown) reveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new function each time
  }, [shown]);
  return (
    <div className={styles.write}>
      <HanziWriterBox writer={writer} label="Draw the missing character" />
      <p className={styles.strokes} role="status">
        {wrong > 0 &&
          `Wrong strokes: ${String(wrong)}. ${String(ALLOWED)} are allowed.`}
      </p>
      {!answered && (
        // Its place is kept while it is hidden, so showing it adds no height. The
        // box’s loading line, above, still goes, and this moves up by it.
        <div
          className={styles.clear}
          style={{ visibility: state === "ready" ? "visible" : "hidden" }}
        >
          <Button
            variant="ghost"
            onClick={() => {
              writer.restart();
              setWrong(0);
            }}
          >
            Clear
          </Button>
        </div>
      )}
    </div>
  );
}
