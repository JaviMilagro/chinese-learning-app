import type { ReactNode } from "react";
import styles from "./WordRow.module.css";

// One word in a list.
export function WordRow({
  word,
  pinyin,
  meanings,
  badge,
  tags,
  onOpen,
  trailing,
  tinted = false,
}: {
  word: string;
  pinyin: string;
  meanings: readonly string[];
  // Beside the pinyin, such as a LevelBadge.
  badge?: ReactNode;
  // Under the meaning, such as where a word was saved from.
  tags?: ReactNode;
  // Opens the word, and the meaning then takes one line; without it the row is
  // only read, and whole.
  onOpen?: () => void;
  // Tags and buttons on the right.
  trailing?: ReactNode;
  // A pale section fill without a shadow, as in the list after a session.
  tinted?: boolean;
}) {
  const text = (
    <>
      <span className={styles.head}>
        <span lang="zh-CN" className={styles.word}>
          {word}
        </span>{" "}
        <span className={styles.pinyin}>{pinyin}</span> {badge}
      </span>{" "}
      <span className={styles.meaning}>{meanings.join("; ")}</span>{" "}
      {tags && <span className={styles.tags}>{tags}</span>}
    </>
  );
  return (
    <div
      className={[styles.row, tinted && styles.tinted]
        .filter(Boolean)
        .join(" ")}
    >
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
