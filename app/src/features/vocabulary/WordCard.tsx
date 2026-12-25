// The card a word is met on (docs/vocabulary.md 5.2).

import { useEffect } from "react";
import { audioUrl } from "../../lib/audio";
import { byId } from "../../lib/levels";
import {
  sections,
  statusTone,
  toneVariables,
  type Tone,
} from "../../lib/theme";
import type { Card } from "../../lib/words";
import { AudioButton } from "../../ui/AudioButton";
import { Disclosure } from "../../ui/Disclosure";
import { useScreenHeading } from "../../ui/focus";
import styles from "./learn.module.css";

const newMeaning: Tone = {
  background: sections.writing.gradient[0],
  border: sections.writing.gradient[1],
  text: sections.writing.text,
};

// One badge at most: a new meaning first, then a separable verb, then the
// measure word, which otherwise joins the note. 个 goes with nearly any noun,
// so it is not pointed out (docs/vocabulary.md 3.5).
function callouts(card: Card) {
  const measure = card.measureWords.find(({ word }) => word !== "个");
  const measureText =
    measure && `Measure word: ${measure.word} (${measure.pinyin})`;
  const main = card.sense
    ? { text: `New meaning at ${byId(card.sense).label}`, tone: newMeaning }
    : card.separable
      ? { text: "Separable · 离合词 (líhécí)", tone: statusTone.mastered }
      : null;
  const badge =
    main ?? (measureText ? { text: measureText, tone: statusTone.due } : null);
  const notes = [card.note, main && measureText].filter(Boolean);
  return { badge, notes };
}

export function WordCard({ card }: { card: Card }) {
  const heading = useScreenHeading(`${card.word} ${card.pinyin}`);
  // A card opens at its top, however far down the list was: after the
  // heading's focus, which may have scrolled to the word.
  useEffect(() => {
    scrollTo(0, 0);
  }, []);
  const { badge, notes } = callouts(card);
  const { before, after, pinyin, english } = card.example;
  const name = `${card.word} ${card.pinyin}`;
  const tone = badge ? toneVariables(badge.tone) : undefined;
  return (
    <section className={styles.card}>
      <div className={styles.meta}>
        <span>
          {byId(card.level).label} · {card.pos} · {card.topic}
        </span>
        {badge && (
          <span className={styles.badge} style={tone}>
            {badge.text}
          </span>
        )}
      </div>
      <div className={styles.head}>
        <h1
          ref={heading}
          tabIndex={-1}
          lang="zh-CN"
          className={styles.word}
          data-length={Math.min(card.word.length, 4)}
        >
          {card.word}
        </h1>
        <p className={styles.pinyin}>{card.pinyin}</p>
        <p className={styles.meaning}>{card.meanings.join("; ")}</p>
      </div>
      {notes.map((note) => (
        <p key={note} className={styles.note} style={tone}>
          {note}
        </p>
      ))}
      {card.audio.word && (
        <div className={styles.listen}>
          <AudioButton src={audioUrl(card.audio.word)} label={name} />
          <AudioButton src={audioUrl(card.audio.word)} label={name} slow />
        </div>
      )}
      <Disclosure label="Character meanings">
        <ul className={styles.parts}>
          {card.parts.map((part, index) => (
            // A word can hold the same character twice.
            <li key={`${String(index)} ${part.char}`}>
              <span lang="zh-CN">{part.char}</span>
              <span>
                <strong>{part.pinyin}</strong> {part.meaning}
              </span>
            </li>
          ))}
        </ul>
      </Disclosure>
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
    </section>
  );
}
