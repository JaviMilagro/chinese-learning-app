// One line of a transcript: who speaks, the Chinese, and what is asked for below.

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
}: {
  speaker: keyof typeof SPEAKERS;
  zh: string;
  pinyin?: string | undefined;
  english?: string | undefined;
  // The line being heard.
  current?: boolean;
}) {
  const [letter, name] = SPEAKERS[speaker];
  return (
    <li className={styles.line} aria-current={current}>
      <span className={styles.speaker} data-speaker={speaker} title={name}>
        <span aria-hidden="true">{letter}</span>
        <span className={styles.name}>{name}: </span>
      </span>
      <span className={styles.text}>
        <span lang="zh-CN" className={styles.zh}>
          {zh}
        </span>
        {pinyin && (
          <span lang="zh-Latn" className={styles.pinyin}>
            {pinyin}
          </span>
        )}
        {english && <span className={styles.english}>{english}</span>}
      </span>
    </li>
  );
}
