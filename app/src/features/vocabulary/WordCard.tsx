// The card a word is met on (docs/vocabulary.md 5.2).

import { byId } from "../../lib/levels";
import {
  sections,
  statusTone,
  toneVariables,
  type Tone,
} from "../../lib/theme";
import type { ReviewItem } from "../../data/functions";
import type { Card } from "../../lib/words";
import { Disclosure } from "../../ui/Disclosure";
import { useScreenHeading } from "../../ui/focus";
import { Example, pointedMeasure, WordClips } from "./cardParts";
import styles from "./learn.module.css";
import { CardDays } from "./Marks";
import { hasParts, wordLength } from "./wordLength";

const newMeaning: Tone = {
  background: sections.writing.gradient[0],
  border: sections.writing.gradient[1],
  text: sections.writing.text,
};

// One badge at most: a new meaning first, then a separable verb, then the
// measure word, which otherwise joins the note.
function callouts(card: Card) {
  const measure = pointedMeasure(card);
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

export function WordCard({
  card,
  item,
}: {
  card: Card;
  // Its row: one that is started shows its right days.
  item?: ReviewItem | undefined;
}) {
  const heading = useScreenHeading(`${card.word} ${card.pinyin}`);
  const { badge, notes } = callouts(card);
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
          data-length={wordLength(card.word)}
        >
          {card.word}
        </h1>
        <p className={styles.pinyin}>{card.pinyin}</p>
        <p className={styles.meaning}>{card.meanings.join("; ")}</p>
        {item && item.startedAt !== null && <CardDays item={item} />}
      </div>
      {notes.map((note) => (
        <p key={note} className={styles.note} style={tone}>
          {note}
        </p>
      ))}
      {card.audio.word && <WordClips clip={card.audio.word} name={name} />}
      {hasParts(card) && (
        <Disclosure label="Character meanings">
          <ul className={styles.parts} data-count={card.parts.length}>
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
      )}
      <Example card={card} />
    </section>
  );
}
