// The answers of an item, as pictures or as Chinese sentences. An answer can
// be changed, and nothing says whether it is right.

import type { TestItem } from "../../lib/content-types";
import { imageUrl } from "../../lib/media";
import { QuizOption } from "../../ui/QuizOption";
import { tapCounts } from "../../lib/once";
import styles from "./mock.module.css";

interface Option {
  key: string;
  word?: string | null | undefined;
  pinyin?: string | null | undefined;
  image?: string | null | undefined;
  // What the picture shows, for those who cannot see it.
  alt?: string | undefined;
}

export function Choices({
  label = "Answers",
  item,
  options,
  chosen,
  onPick,
}: {
  label?: string;
  item: TestItem;
  options: readonly Option[];
  chosen: string | undefined;
  onPick: (key: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      // A bank of pictures, and more than the three of a choice, stand two to
      // a row.
      className={
        item.type === "listen_pic_match" || options.length > 4
          ? styles.grid
          : styles.choices
      }
    >
      {options.map(({ key, word, pinyin, image, alt }) =>
        image ? (
          <button
            key={key}
            type="button"
            className={styles.picture}
            aria-label={alt ? `Picture ${key}. ${alt}` : `Picture ${key}`}
            aria-pressed={chosen === key}
            // The second tap of a double tap on what stood here before, such
            // as the play button, does not answer.
            onClick={(event) => {
              if (tapCounts(event.detail)) onPick(key);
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
