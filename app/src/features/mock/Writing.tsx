// The two kinds of Writing that are written (docs/test-me.md §3.2): a
// character drawn from its pinyin, and a sentence about a picture. A mock says
// nothing of either before its end.

import { useState } from "react";
import type { TestItem } from "../../lib/content-types";
import { imageUrl } from "../../lib/media";
import { Sentence } from "../../ui/Sentence";
import { WriteChar } from "../../ui/WriteChar";
import styles from "./mock.module.css";

// As long as the server takes (server/app/routers/mock.py).
const MOST = 500;
// Counted in characters, as the server counts.
const cut = (value: string) => Array.from(value).slice(0, MOST).join("");

export function Draw({
  item,
  drawn,
  onDraw,
}: {
  item: TestItem;
  // What is kept of it; "" is drawn with too many wrong strokes.
  drawn: string | undefined;
  onDraw: (value: string | null) => void;
}) {
  const { hanzi, tokensWithPinyin, gapPinyin } = item.prompt;
  const target = item.answer.targetChar;
  if (!target) throw new Error(`No character for ${item.itemId}`);
  return (
    <>
      <section className={styles.card}>
        {hanzi && (
          <Sentence
            hanzi={hanzi}
            tokens={tokensWithPinyin}
            pinyin={item.showPinyin === "all"}
            gapPinyin={gapPinyin}
          />
        )}
      </section>
      <div className={styles.draw}>
        <WriteChar
          target={target}
          finished={drawn !== undefined}
          onAnswer={onDraw}
          onClear={() => {
            onDraw(null);
          }}
        />
      </div>
    </>
  );
}

export function Compose({
  item,
  text,
  onWrite,
}: {
  item: TestItem;
  text: string;
  onWrite: (value: string) => void;
}) {
  const { image, alt, givenWord } = item.prompt;
  const word = givenWord ?? "";
  const label = `Your sentence for question ${String(item.itemNumber)}, using ${word}`;
  // What the box shows. `maxLength` does not hold while a Chinese keyboard is
  // composing, and cutting the box then would break the typing: what is kept is
  // cut at once, the box when the composing ends.
  const [typed, setTyped] = useState(text);
  return (
    <section className={styles.card}>
      {image && (
        <img className={styles.photo} src={imageUrl(image)} alt={alt ?? ""} />
      )}
      <p lang="zh-CN" className={styles.word}>
        {word}
      </p>
      <textarea
        aria-label={label}
        lang="zh-CN"
        className={styles.answer}
        rows={3}
        maxLength={MOST}
        placeholder={`请用「${word}」写一个句子……`}
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
          onWrite(cut(event.target.value));
        }}
        onCompositionEnd={(event) => {
          setTyped(cut(event.currentTarget.value));
        }}
      />
    </section>
  );
}
