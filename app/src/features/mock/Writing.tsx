// The two kinds of Writing that are written (docs/test-me.md §3.2): a
// character from its pinyin, drawn on paper or picked on a computer, and a
// sentence about a picture. A mock says nothing of either before its end.

import { useEffect, useRef, useState } from "react";
import type { TestItem } from "../../lib/content-types";
import { plural } from "../../lib/format";
import { imageUrl } from "../../lib/media";
import { Sentence } from "../../ui/Sentence";
import { WriteChar } from "../../ui/WriteChar";
import { candidatesFor } from "./candidates";
import styles from "./mock.module.css";

// As long as the server takes (server/app/routers/mock.py).
const MOST = 500;
// Counted in characters, as the server counts.
const cut = (value: string) => Array.from(value).slice(0, MOST).join("");

// The sentence with its gap.
function Gapped({ item }: { item: TestItem }) {
  const { hanzi, tokensWithPinyin, gapPinyin } = item.prompt;
  return (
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
  );
}

// The character typed by its pinyin and picked among those read so.
export function Pick({
  item,
  picked,
  onPick,
}: {
  item: TestItem;
  picked: string | undefined;
  onPick: (value: string | null) => void;
}) {
  const [typed, setTyped] = useState("");
  const box = useRef<HTMLInputElement>(null);
  const found = candidatesFor(typed);
  // The one picked before stands there when its page comes back.
  const offered =
    picked && !found.includes(picked) ? [picked, ...found] : found;
  return (
    <>
      <Gapped item={item} />
      <input
        ref={box}
        type="text"
        aria-label="Type the pinyin of the missing character"
        placeholder="Type its pinyin"
        lang="zh-Latn"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        className={styles.typed}
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
      {/* The one line all along, so that each change is read out. Where
          there are characters to see, only a screen reader needs it. */}
      <p
        role="status"
        className={found.length > 0 ? styles.unseen : styles.status}
      >
        {found.length > 0
          ? plural(found.length, "character")
          : typed.trim() && "No character for this pinyin"}
      </p>
      <div role="group" aria-label="Characters" className={styles.candidates}>
        {offered.map((char) => (
          <button
            key={char}
            type="button"
            lang="zh-CN"
            className={styles.candidate}
            aria-pressed={char === picked}
            onClick={(event) => {
              // Not the second tap of a double tap.
              if (event.detail > 1) return;
              // One offered only as the picked one goes with the pick.
              if (char === picked) box.current?.focus();
              onPick(char === picked ? null : char);
            }}
          >
            {char}
          </button>
        ))}
      </div>
    </>
  );
}

export function Draw({
  item,
  drawn,
  picked,
  onDraw,
  onPick,
}: {
  item: TestItem;
  // What is kept of it; "" is drawn with too many wrong strokes.
  drawn: string | undefined;
  // Picked before, where the box could not load: it is not drawn any more.
  picked: boolean;
  onDraw: (value: string | null) => void;
  onPick: (value: string | null) => void;
}) {
  const target = item.answer.targetChar;
  if (!target) throw new Error(`No character for ${item.itemId}`);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  const focused = useRef(false);
  // Whether the screen goes on below what is seen of it.
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const look = () => {
      const page = document.documentElement;
      setBelow(page.scrollHeight - page.clientHeight - window.scrollY > 1);
    };
    // The box arrives later than the screen, and makes it longer.
    const size = new ResizeObserver(look);
    size.observe(document.body);
    addEventListener("scroll", look, { passive: true });
    addEventListener("resize", look);
    return () => {
      size.disconnect();
      removeEventListener("scroll", look);
      removeEventListener("resize", look);
    };
  }, []);
  // The box that had the focus is gone: the line that says why takes it.
  useEffect(() => {
    if (failed && focused.current) line.current?.focus();
  }, [failed]);
  // No box to draw in: this one is picked, as on a computer.
  if (failed || picked)
    return (
      <>
        {failed && (
          <p ref={line} tabIndex={-1} role="alert" className={styles.status}>
            The writing box could not load. Pick the character instead.
          </p>
        )}
        <Pick item={item} picked={drawn} onPick={onPick} />
      </>
    );
  return (
    <>
      <Gapped item={item} />
      <div ref={box} className={styles.draw}>
        <WriteChar
          target={target}
          finished={drawn !== undefined}
          onAnswer={onDraw}
          onClear={() => {
            onDraw(null);
          }}
          onFail={() => {
            focused.current = !!box.current?.contains(document.activeElement);
            setFailed(true);
          }}
        />
        {below && (
          <span aria-hidden="true" className={styles.more}>
            More ↓
          </span>
        )}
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
    <section className={`${styles.card ?? ""} ${styles.sentence ?? ""}`}>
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
