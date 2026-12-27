// The two kinds of Writing that are written (docs/test-me.md §3.2): a
// character drawn from its pinyin, and a sentence about a picture. A mock says
// nothing of either before its end.

import type { TestItem } from "../../lib/content-types";
import { imageUrl } from "../../lib/media";
import { Sentence } from "../../ui/Sentence";
import { WriteChar } from "../../ui/WriteChar";
import styles from "./mock.module.css";

// As long as the server takes (docs/contracts/api.md, Mock results).
const MOST = 500;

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
      <WriteChar
        target={target}
        finished={drawn !== undefined}
        onAnswer={onDraw}
        onClear={() => {
          onDraw(null);
        }}
      />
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
  const label = `Your sentence for question ${String(item.itemNumber)}`;
  return (
    <section className={styles.card}>
      {image && (
        <img className={styles.photo} src={imageUrl(image)} alt={alt ?? ""} />
      )}
      <p lang="zh-CN" className={styles.word}>
        {givenWord}
      </p>
      <textarea
        aria-label={label}
        lang="zh-CN"
        className={styles.answer}
        rows={3}
        maxLength={MOST}
        value={text}
        onChange={(event) => {
          onWrite(event.target.value);
        }}
      />
    </section>
  );
}
