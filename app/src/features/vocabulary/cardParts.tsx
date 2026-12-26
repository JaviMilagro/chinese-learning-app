// What the word card and the recall card both show of a word.

import { audioUrl } from "../../lib/audio";
import type { Card } from "../../lib/words";
import { AudioButton } from "../../ui/AudioButton";
import styles from "./learn.module.css";

// 个 goes with nearly any noun, so it is not pointed out (vocabulary 3.5).
export const pointedMeasure = (card: Card) =>
  card.measureWords.find(({ word }) => word !== "个");

// The word, at its own speed and slowly.
export function WordClips({ clip, name }: { clip: string; name: string }) {
  return (
    <div className={styles.listen}>
      <AudioButton src={audioUrl(clip)} label={name} />
      <AudioButton src={audioUrl(clip)} label={name} slow />
    </div>
  );
}

export function Example({ card }: { card: Card }) {
  const { before, after, pinyin, english } = card.example;
  return (
    <div className={styles.example}>
      <div className={styles.exampleHead}>
        <h2>Example sentence</h2>
        {card.audio.example && (
          <AudioButton
            src={audioUrl(card.audio.example)}
            label="the example sentence"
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
