// The exam's words or question, in Chinese only (docs/test-me-speaking.md §3.2).
// Each clause is a box of its own, so that a line ends at the punctuation; only a
// clause longer than a line breaks inside, by the rules of Chinese, which start
// no line with a comma.

import styles from "./speaking.module.css";

const AFTER_PUNCTUATION = /(?<=[，。？！；：])(?![，。？！；：”’）])/;

export function Asked({ text }: { text: string }) {
  const clauses = text.split(AFTER_PUNCTUATION);
  return (
    <p lang="zh-CN" className={styles.asked}>
      {clauses.length > 1
        ? clauses.map((clause, i) => <span key={i}>{clause}</span>)
        : text}
    </p>
  );
}
