import { answerTone, toneVariables } from "../lib/theme";
import { tapCounts } from "../lib/once";
import styles from "./QuizOption.module.css";

const MARKS = {
  correct: { sign: "✓", word: "Correct" },
  wrong: { sign: "✗", word: "Wrong" },
};

// One answer of a question. A button, not a radio: picking answers at once, so
// the arrow keys must not pick. A marked question is said once, by its right
// answer, so a screen marks that one and the one picked.
export function QuizOption({
  letter,
  text,
  chinese = false,
  image,
  pinyin,
  meta,
  chosen,
  skipped = false,
  mark,
  onPick,
}: {
  letter: string;
  text: string;
  chinese?: boolean;
  // A picture to show in place of the text, which then says what it shows.
  image?: string;
  pinyin?: string;
  // A second line, such as the meaning once it is answered.
  meta?: string;
  chosen: boolean;
  // The learner gave no answer, so none was wrong.
  skipped?: boolean;
  mark?: "correct" | "wrong";
  // Left out once the question is answered.
  onPick?: () => void;
}) {
  const lang = chinese ? "zh-CN" : undefined;
  const said =
    mark !== "correct" ? null : chosen ? (
      "Correct"
    ) : (
      <>
        {!skipped && "Not right. "}
        The answer is {letter}, <span lang={lang}>{text}</span>.
      </>
    );
  return (
    <>
      <button
        type="button"
        className={styles.option}
        style={mark && toneVariables(answerTone[mark])}
        data-mark={mark}
        aria-pressed={chosen}
        // Not `disabled`, which would drop the focus.
        aria-disabled={!onPick}
        // The second click of a double tap on what was here before, such as
        // "Next", does not answer a question not yet read.
        onClick={(event) => {
          if (tapCounts(event.detail)) onPick?.();
        }}
      >
        <span className={styles.letter}>{letter}</span>{" "}
        <span className={styles.body}>
          {pinyin && <span className={styles.pinyin}>{pinyin}</span>}{" "}
          {image ? (
            <img className={styles.picture} src={image} alt={text} />
          ) : (
            <span
              lang={lang}
              className={chinese ? styles.chinese : styles.text}
            >
              {text}
            </span>
          )}{" "}
          {meta && <span className={styles.meta}>{meta}</span>}
        </span>
        {mark && (
          <span className={styles.mark}>
            {" "}
            <span aria-hidden="true">{MARKS[mark].sign}</span>{" "}
            {MARKS[mark].word}
          </span>
        )}
      </button>
      {/* Always there, so that what is put in it is heard. */}
      <span role="status" className={styles.said}>
        {said}
      </span>
    </>
  );
}
