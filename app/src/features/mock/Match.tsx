// A question of a matching part: its sentence, then the bank it shares with its
// neighbours, whose entries are what one taps.

import { useState } from "react";
import type { TestItem } from "../../lib/content-types";
import { imageUrl } from "../../lib/media";
import { Sentence } from "../../ui/Sentence";
import { bankOf } from "./bank";
import styles from "./mock.module.css";
import type { Paper } from "./paper";

export function Match({
  paper,
  item,
  answers,
  onPick,
}: {
  paper: Paper;
  item: TestItem;
  answers: Readonly<Record<string, string>>;
  onPick: (letter: string | null) => void;
}) {
  const [moved, setMoved] = useState("");
  const bank = bankOf(paper, item);
  const pinyin = item.showPinyin === "all";
  const chosen = answers[item.itemId];
  const picked = bank.find(({ letter }) => letter === chosen);
  // The number of the other question that has each letter.
  const used = new Map(
    paper.form.items
      .filter(
        (one) =>
          one.stimulusId === item.stimulusId && one.itemId !== item.itemId,
      )
      .map((one) => [answers[one.itemId], one.itemNumber]),
  );
  const { hanzi, tokensWithPinyin, gapPinyin, image, alt } = item.prompt;
  return (
    <>
      <section className={styles.card}>
        {/* A character with a part missing, and how it is said. */}
        {gapPinyin && <p lang="zh-Latn">{gapPinyin}</p>}
        {image && (
          <img className={styles.photo} src={imageUrl(image)} alt={alt ?? ""} />
        )}
        {hanzi && (
          <Sentence
            hanzi={hanzi}
            tokens={tokensWithPinyin}
            pinyin={pinyin}
            {...(picked?.word
              ? {
                  filled: {
                    word: picked.word,
                    pinyin:
                      picked.tokensWithPinyin
                        ?.map((token) => token.pinyin)
                        .join(" ") ?? null,
                  },
                }
              : {})}
          />
        )}
      </section>
      <div
        role="group"
        aria-label={`Answers to question ${String(item.itemNumber)}`}
        // Replies are sentences, and take the width.
        className={
          item.type === "read_reply_match"
            ? styles.replies
            : bank.some(({ image }) => image)
              ? `${styles.bank ?? ""} ${styles.pictures ?? ""} ${(bank.length > 4 ? styles.many : styles.few) ?? ""}`
              : styles.bank
        }
      >
        {bank.map(({ letter, image, alt, word, tokensWithPinyin: tokens }) => {
          const by = used.get(letter);
          const says =
            by === undefined ? "" : `, used in question ${String(by)}`;
          return (
            <button
              key={letter}
              type="button"
              className={styles.entry}
              aria-label={
                image
                  ? `Picture ${letter}${says}${alt ? `. ${alt}` : ""}`
                  : undefined
              }
              aria-pressed={letter === chosen}
              onClick={(event) => {
                // Not the second tap of a double tap. The one already picked
                // takes the answer back.
                if (event.detail >= 2) return;
                setMoved(
                  by === undefined ? "" : `Moved from question ${String(by)}`,
                );
                onPick(letter === chosen ? null : letter);
              }}
            >
              <span className={styles.letter}>{letter}</span>{" "}
              {by !== undefined && (
                <span className={styles.used}>
                  <span aria-hidden="true">#{by}</span>
                  <span className={styles.unseen}>{says}</span>
                </span>
              )}
              {image ? (
                <img src={imageUrl(image)} alt="" />
              ) : (
                <Sentence
                  inline
                  hanzi={word ?? ""}
                  tokens={tokens ?? null}
                  pinyin={pinyin}
                />
              )}
            </button>
          );
        })}
      </div>
      {/* Always there, so that what is put in it is heard. */}
      <p role="status" className={styles.unseen}>
        {moved}
      </p>
    </>
  );
}
