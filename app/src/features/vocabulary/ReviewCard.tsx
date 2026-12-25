// The recall card: the word alone, then all about it.

import { audioUrl } from "../../lib/audio";
import { byId } from "../../lib/levels";
import { statusTone, toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { AudioButton } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import { useState } from "react";
import { Example, WordClips } from "./cardParts";
import styles from "./review.module.css";
import type { ReviewWord } from "./reviewRound";
import { wordLength } from "./wordLength";

export function Retry({ retry }: { retry: number }) {
  if (retry === 0) return null;
  return (
    <span className={styles.badge} style={toneVariables(statusTone.mistake)}>
      Retry ({retry}/3)
    </span>
  );
}

function Word({ word }: { word: ReviewWord }) {
  const heading = useScreenHeading("Review");
  return (
    <h1
      ref={heading}
      tabIndex={-1}
      lang="zh-CN"
      className={styles.word}
      data-length={wordLength(word.word)}
    >
      {word.word}
    </h1>
  );
}

export function Front({
  word,
  retry,
  onShow,
}: {
  word: ReviewWord;
  retry: number;
  onShow: () => void;
}) {
  const [hint, setHint] = useState(false);
  const clip = word.card?.audio.word;
  return (
    <>
      <section className={`${String(styles.card)} ${String(styles.front)}`}>
        <Retry retry={retry} />
        <div className={styles.centre}>
          <Word word={word} />
          {hint && <p className={styles.pinyin}>{word.pinyin}</p>}
          <div className={styles.row}>
            {/* The name does not say the pinyin, which is the hint. */}
            {clip && <AudioButton src={audioUrl(clip)} label="the word" />}
            <button
              type="button"
              className={styles.hint}
              aria-pressed={hint}
              onClick={() => {
                setHint(!hint);
              }}
            >
              {hint ? "Hide pinyin" : "Pinyin hint"}
            </button>
          </div>
        </div>
      </section>
      <Button
        onClick={(clicks) => {
          // The second tap of a double tap on a rating lands here.
          if (clicks < 2) onShow();
        }}
      >
        Show answer
      </Button>
    </>
  );
}

// The word taken apart, a character at a time.
const breakdown = ({ parts, pos }: Card) => {
  const said = parts.map((p) => `${p.char} (${p.pinyin}) ${p.meaning}`);
  return parts.length === 1
    ? `${String(said[0])} · single-character ${pos}`
    : said.join(" · ");
};

export function Back({ word, retry }: { word: ReviewWord; retry: number }) {
  const { card, item } = word;
  const name = `${word.word} ${word.pinyin}`;
  // 个 goes with nearly any noun, so it is not pointed out (vocabulary 3.5).
  const measure = card?.measureWords.find((m) => m.word !== "个");
  return (
    <section className={`${String(styles.card)} ${String(styles.back)}`}>
      <div className={styles.meta}>
        <span>
          {byId(card?.level ?? item.level).label}
          {card && ` · ${card.pos}`}
        </span>
        <span className={styles.row}>
          <Retry retry={retry} />
          {measure && (
            <span
              className={styles.badge}
              style={toneVariables(statusTone.due)}
            >
              mw: {measure.word} ({measure.pinyin})
            </span>
          )}
        </span>
      </div>
      {/* The buttons go under the word when it leaves them no room. */}
      <div className={styles.split}>
        <div>
          <Word word={word} />
          <p className={styles.pinyin}>{word.pinyin}</p>
        </div>
        {card?.audio.word && (
          <WordClips clip={card.audio.word} name={name} short />
        )}
      </div>
      <div className={styles.said}>
        <p className={styles.meaning}>{word.meanings.join("; ")}</p>
        {card && <p className={styles.breakdown}>{breakdown(card)}</p>}
      </div>
      {card && <Example card={card} title="Example" />}
    </section>
  );
}
