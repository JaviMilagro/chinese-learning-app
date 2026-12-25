// The card a word is met on (docs/vocabulary.md 5.2).

import { audioUrl } from "../../lib/audio";
import { byId } from "../../lib/levels";
import type { Card } from "../../lib/words";
import { AudioButton } from "../../ui/AudioButton";
import { Disclosure } from "../../ui/Disclosure";
import { useScreenHeading } from "../../ui/focus";
import styles from "./learn.module.css";

// One badge at most: a new meaning first, then a separable verb, then the
// measure word, which otherwise joins the note.
function callouts(card: Card) {
  const measure = card.measureWords[0];
  const measureText = measure && `${measure.word} (${measure.pinyin})`;
  const main = card.sense
    ? `New meaning at ${byId(card.sense).label}`
    : card.separable
      ? "Separable · 离合词 (líhécí)"
      : null;
  const badge = main ?? (measureText && `Measure word: ${measureText}`);
  const notes = [
    card.note,
    main && measureText && `Measure word: ${measureText}`,
  ].filter(Boolean);
  return { badge, notes };
}

export function WordCard({ card }: { card: Card }) {
  const heading = useScreenHeading(`${card.word} ${card.pinyin}`);
  const { badge, notes } = callouts(card);
  const { before, after, pinyin, english } = card.example;
  const name = `${card.word} ${card.pinyin}`;
  return (
    <section className={styles.card}>
      <div className={styles.meta}>
        <span>
          {byId(card.level).label} · {card.pos} · {card.topic}
        </span>
        {badge && <span className={styles.badge}>{badge}</span>}
      </div>
      <div className={styles.head}>
        <h1
          ref={heading}
          tabIndex={-1}
          lang="zh-CN"
          className={styles.word}
          data-long={card.word.length > 2}
        >
          {card.word}
        </h1>
        <p className={styles.pinyin}>{card.pinyin}</p>
        <p className={styles.meaning}>{card.meanings.join("; ")}</p>
      </div>
      {notes.map((note) => (
        <p key={note} className={styles.note}>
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
              compact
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
