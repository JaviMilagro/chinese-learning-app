// Chinese with its pinyin above each word where the question shows it
// (docs/test-me.md §5.2, showPinyin), and the one gap it may have.

import { Fragment } from "react";
import type { Tokens } from "../../lib/content-types";
import styles from "./quiz.module.css";

const GAP = "____";

export function Sentence({
  hanzi,
  tokens,
  pinyin,
  filled,
}: {
  hanzi: string;
  tokens: Tokens;
  pinyin: boolean;
  // What stands in the gap once the question is answered.
  filled?: { word: string; pinyin: string | null };
}) {
  const parts =
    tokens ??
    hanzi
      .split(new RegExp(`(${GAP})`))
      .filter(Boolean)
      .map((part) => ({ hanzi: part, pinyin: null }));
  return (
    <p lang="zh-CN" className={styles.sentence}>
      {parts.map((part, i) => {
        const gap = part.hanzi === GAP;
        const word = gap ? (filled?.word ?? "") : part.hanzi;
        const above = gap ? (filled?.pinyin ?? null) : part.pinyin;
        const text = gap ? (
          <span className={styles.gap}>
            {word || <span className={styles.unseen}>gap</span>}
          </span>
        ) : (
          word
        );
        return (
          <Fragment key={i}>
            {pinyin && above ? (
              <ruby>
                {text}
                <rt lang="zh-Latn">{above}</rt>
              </ruby>
            ) : (
              text
            )}
          </Fragment>
        );
      })}
    </p>
  );
}
