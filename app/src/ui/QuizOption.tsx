import { answerTone, toneVariables } from "../lib/theme";
import styles from "./QuizOption.module.css";

const MARKS = {
  correct: { sign: "✓", word: "Correct" },
  wrong: { sign: "✗", word: "Wrong" },
};

// One answer of a question. A button, not a radio: picking answers at once, so
// the arrow keys must not pick.
export function QuizOption({
  letter,
  text,
  chinese = false,
  pinyin,
  meta,
  chosen,
  mark,
  onPick,
}: {
  letter: string;
  text: string;
  chinese?: boolean;
  pinyin?: string;
  // A second line, such as the meaning once it is answered.
  meta?: string;
  chosen: boolean;
  mark?: "correct" | "wrong";
  // Left out once the question is answered.
  onPick?: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.option}
      style={mark && toneVariables(answerTone[mark])}
      data-mark={mark}
      aria-pressed={chosen}
      // Not `disabled`, which would drop the focus.
      aria-disabled={!onPick}
      onClick={onPick}
    >
      <span className={styles.letter}>{letter}</span>{" "}
      <span className={styles.body}>
        {pinyin && <span className={styles.pinyin}>{pinyin}</span>}{" "}
        <span
          lang={chinese ? "zh-CN" : undefined}
          className={chinese ? styles.chinese : styles.text}
        >
          {text}
        </span>{" "}
        {meta && <span className={styles.meta}>{meta}</span>}
      </span>
      {mark && (
        <span className={styles.mark}>
          {" "}
          <span aria-hidden="true">{MARKS[mark].sign}</span> {MARKS[mark].word}
        </span>
      )}
    </button>
  );
}
