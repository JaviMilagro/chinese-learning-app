// The gap-fill: six words, one sentence. Pinyin is printed at HSK 1 and 2, as
// on the paper, and no English until the answer is checked.

import { useEffect, useRef, useState } from "react";
import { plural } from "../../lib/format";
import { statusTone, toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import { gapPinyin, type Bank } from "./gapFill";
import styles from "./review.module.css";
import { Retry } from "./ReviewCard";
import type { Session } from "./reviewRound";

const LETTERS = "ABCDEF";

// What checking tells. It takes the focus: the button that was pressed is gone.
function Result({
  card,
  right,
  answer,
}: {
  card: Card;
  right: boolean;
  // The letter of the word that fits.
  answer: string;
}) {
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    result.current?.focus();
  }, []);
  const tone = right ? statusTone.mastered : statusTone.mistake;
  return (
    <div ref={result} tabIndex={-1} className={styles.result}>
      <p>
        <span className={styles.badge} style={toneVariables(tone)}>
          {right ? "Correct" : `Answer: ${answer}`}
        </span>{" "}
        <span lang="zh-CN">{card.word}</span> <strong>{card.pinyin}</strong>
      </p>
      <p>
        {card.meanings.join("; ")} · {card.example.pinyin}
      </p>
      <p className={styles.english}>{card.example.english}</p>
    </div>
  );
}

export function ReviewGap({
  card,
  bank,
  level,
  rated,
  retry,
  checked,
  onCheck,
}: {
  card: Card;
  bank: Bank;
  level: number;
  rated: Session["rated"];
  retry: number;
  checked: boolean;
  onCheck: () => void;
}) {
  const heading = useScreenHeading("Gap-fill");
  const [picked, setPicked] = useState<Card>();
  const pinyin = level <= 2;
  const gap = pinyin && !checked ? gapPinyin(card) : null;
  // The words of this bank that are done, by their number in it.
  const used = (option: Card) => {
    const number = bank.words.indexOf(option) + 1;
    const done = rated.some((r) => r.itemKey === option.id);
    return number > 0 && done ? number : null;
  };
  const shown = checked ? card : picked;
  const spares = bank.options.length - bank.words.length;
  return (
    <>
      <section className={styles.card}>
        <div className={styles.meta}>
          <h1 ref={heading} tabIndex={-1} className={styles.title}>
            Word bank
          </h1>
          <span>Pick a word ({plural(spares, "spare")})</span>
        </div>
        <div role="group" aria-label="Word bank" className={styles.bank}>
          {bank.options.map((option, i) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={picked === option}
              disabled={checked}
              onClick={(event) => {
                // Not the second click of a double tap on the last rating.
                if (event.detail < 2) setPicked(option);
              }}
            >
              <span className={styles.letter}>
                {LETTERS[i]}
                {used(option) && <span>#{used(option)}</span>}
              </span>
              {pinyin && <span className={styles.line}>{option.pinyin}</span>}
              <span lang="zh-CN">{option.word}</span>
            </button>
          ))}
        </div>
      </section>
      <section className={styles.card}>
        <div className={styles.meta}>
          <span role="status">
            {picked
              ? `Picked ${String(LETTERS[bank.options.indexOf(picked)])}`
              : "Pick A–F"}
          </span>
          <Retry retry={retry} />
        </div>
        {gap && (
          <p className={styles.line}>
            {gap.before} <strong>{picked?.pinyin ?? "____"}</strong> {gap.after}
          </p>
        )}
        <p lang="zh-CN" className={styles.sentence}>
          {card.example.before}
          <span className={styles.blank}>{shown?.word ?? "？"}</span>
          {card.example.after}
        </p>
        {checked && picked && (
          <Result
            card={card}
            right={picked === card}
            answer={String(LETTERS[bank.options.indexOf(card)])}
          />
        )}
      </section>
      {!checked && (
        <div className={styles.foot}>
          <Button
            disabled={!picked}
            onClick={(clicks) => {
              if (clicks < 2) onCheck();
            }}
          >
            Check answer
          </Button>
        </div>
      )}
    </>
  );
}
