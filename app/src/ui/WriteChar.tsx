// A character drawn from memory and marked as on paper (docs/test-me.md §3.2,
// `write_char_pinyin`): right when every stroke is drawn with at most two wrong
// ones since the last clear. For another character, key it by the item.

import { useEffect, useState } from "react";
import { Button } from "./Button";
import { HanziWriterBox } from "./HanziWriterBox";
import { useHanziWriter } from "./useHanziWriter";
import styles from "./WriteChar.module.css";

const ALLOWED = 2;

export function WriteChar({
  target,
  answered = false,
  finished = false,
  tellsWrong = false,
  onAnswer,
  onClear,
  onFail,
}: {
  target: string;
  // Marked for good: the character stands there, and there is no Clear.
  answered?: boolean;
  // Drawn to the end before, and may be done again: it stands there, over Clear.
  finished?: boolean;
  // Says the count of wrong strokes, which an exam does not.
  tellsWrong?: boolean;
  // The character once it is drawn well enough, else nothing of it.
  onAnswer: (answer: string) => void;
  // What was drawn is taken away.
  onClear?: () => void;
  // The box could not load: nothing can be drawn in it.
  onFail?: () => void;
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
  // Drawn or not, right or not, and after a reload.
  const { state, reveal } = writer;
  const shown = (answered || finished) && state === "ready";
  useEffect(() => {
    if (shown) reveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new function each time
  }, [shown]);
  useEffect(() => {
    if (state === "failed") onFail?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new function each time
  }, [state]);
  return (
    <div className={styles.write}>
      <HanziWriterBox writer={writer} label="Draw the missing character" />
      {tellsWrong && (
        <p className={styles.strokes} role="status">
          {wrong > 0 &&
            `Wrong strokes: ${String(wrong)}. ${String(ALLOWED)} are allowed.`}
        </p>
      )}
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
              onClear?.();
            }}
          >
            Clear
          </Button>
        </div>
      )}
    </div>
  );
}
