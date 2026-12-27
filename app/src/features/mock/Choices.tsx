// The three answers of a question, as pictures or as Chinese sentences. An
// answer can be changed, and nothing says whether it is right.

import type { TestItem } from "../../lib/content-types";
import { imageUrl } from "../../lib/media";
import { QuizOption } from "../../ui/QuizOption";
import styles from "./mock.module.css";

export function Choices({
  item,
  chosen,
  onPick,
}: {
  item: TestItem;
  chosen: string | undefined;
  onPick: (key: string) => void;
}) {
  return (
    <div role="group" aria-label="Answers" className={styles.choices}>
      {item.options.map(({ key, word, pinyin, image }) =>
        image ? (
          <button
            key={key}
            type="button"
            className={styles.picture}
            aria-label={`Picture ${key}`}
            aria-pressed={chosen === key}
            // The second tap of a double tap on what stood here before, such
            // as the play button, does not answer.
            onClick={(event) => {
              if (event.detail < 2) onPick(key);
            }}
          >
            <span aria-hidden="true" className={styles.letter}>
              {key}
            </span>
            <img src={imageUrl(image)} alt="" />
          </button>
        ) : (
          <QuizOption
            key={key}
            letter={key}
            text={word ?? ""}
            chinese
            {...(item.showPinyin === "all" && pinyin ? { pinyin } : {})}
            chosen={chosen === key}
            onPick={() => {
              onPick(key);
            }}
          />
        ),
      )}
    </div>
  );
}
