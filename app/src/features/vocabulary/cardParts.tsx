// What the word card and the recall card both show of a word.

import { audioUrl } from "../../lib/audio";
import type { Card } from "../../lib/words";
import { AudioButton } from "../../ui/AudioButton";
import styles from "./learn.module.css";

// 个 goes with nearly any noun, so it is not pointed out (vocabulary 3.5).
export const pointedMeasure = (card: Card) =>
  card.measureWords.find(({ word }) => word !== "个");

// The word, at its own speed and slowly.
export function WordClips({
  clip,
  name,
  short = false,
}: {
  clip: string;
  name: string;
  // The slow button says only its speed.
  short?: boolean;
}) {
  return (
    <div className={styles.listen}>
      <AudioButton src={audioUrl(clip)} label={name} />
      <AudioButton src={audioUrl(clip)} label={name} slow compact={short} />
    </div>
  );
}

export function Example({
  card,
  title = "Example sentence",
}: {
  card: Card;
  title?: string;
}) {
  const { before, after, pinyin, english } = card.example;
  return (
    <div className={styles.example}>
      <div className={styles.exampleHead}>
        <h2>{title}</h2>
        {card.audio.example && (
          <AudioButton
            src={audioUrl(card.audio.example)}
            label="the example sentence"
            small
          />
        )}
      </div>
      <p lang="zh-CN" className={styles.sentence}>
        {before}
        <strong>{card.word}</strong>
        {after}
      </p>
      <p className={styles.sentencePinyin}>{pinyin}</p>
      <p className={styles.english}>{english}</p>
    </div>
  );
}
