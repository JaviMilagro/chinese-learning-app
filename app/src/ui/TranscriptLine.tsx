// One line of a transcript: who speaks, the Chinese, and what is asked for below.

import type { ReactNode } from "react";
import styles from "./TranscriptLine.module.css";

const SPEAKERS = {
  A: ["A", "Speaker A"],
  B: ["B", "Speaker B"],
  narrator: ["N", "Narrator"],
} as const;

export function TranscriptLine({
  speaker,
  zh,
  pinyin,
  english,
  current = false,
  marked = false,
  mark,
  action,
  children,
}: {
  speaker: keyof typeof SPEAKERS;
  zh: string;
  pinyin?: string | undefined;
  english?: string | undefined;
  // The line being heard.
  current?: boolean;
  // A line to look at again, such as one a learner missed.
  marked?: boolean;
  // The characters of `zh` to highlight, from and up to.
  mark?: readonly number[] | undefined;
  // A button of the line, at its end.
  action?: ReactNode;
  // What is said of the line, under it.
  children?: ReactNode;
}) {
  const [letter, name] = SPEAKERS[speaker];
  const [from, to] = mark ?? [];
  return (
    <li
      className={styles.line}
      aria-current={current}
      data-marked={marked || undefined}
    >
      <span className={styles.speaker} data-speaker={speaker} title={name}>
        <span aria-hidden="true">{letter}</span>
        <span className={styles.name}>{name}: </span>
      </span>
      <span className={styles.text}>
        <span lang="zh-CN" className={styles.zh}>
          {from === undefined ? (
            zh
          ) : (
            <>
              {zh.slice(0, from)}
              <mark className={styles.mark}>{zh.slice(from, to)}</mark>
              {zh.slice(to)}
            </>
          )}
        </span>
        {pinyin && (
          <span lang="zh-Latn" className={styles.pinyin}>
            {pinyin}
          </span>
        )}
        {english && <span className={styles.english}>{english}</span>}
        {children}
      </span>
      {action}
    </li>
  );
}
