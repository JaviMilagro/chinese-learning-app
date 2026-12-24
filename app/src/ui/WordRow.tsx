import type { ReactNode } from "react";
import styles from "./WordRow.module.css";

// One word in a list.
export function WordRow({
  word,
  pinyin,
  meaning,
  badge,
  onOpen,
  trailing,
}: {
  word: string;
  pinyin: string;
  meaning: string;
  // Beside the pinyin, such as a LevelBadge.
  badge?: ReactNode;
  // Opens the word; without it the row is only read.
  onOpen?: () => void;
  // Tags and buttons on the right.
  trailing?: ReactNode;
}) {
  const text = (
    <>
      <span className={styles.head}>
        <span lang="zh-CN" className={styles.word}>
          {word}
        </span>{" "}
        <span className={styles.pinyin}>{pinyin}</span> {badge}
      </span>{" "}
      <span className={styles.meaning}>{meaning}</span>
    </>
  );
  return (
    <div className={styles.row}>
      {onOpen ? (
        <button type="button" className={styles.main} onClick={onOpen}>
          {text}
        </button>
      ) : (
        <div className={styles.main}>{text}</div>
      )}
      {trailing && <div className={styles.trailing}>{trailing}</div>}
    </div>
  );
}
