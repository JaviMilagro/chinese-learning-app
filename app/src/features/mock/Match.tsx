// A matching part: the letters once, then each item with its own row of them.

import type { TestItem } from "../../lib/content-types";
import { imageUrl } from "../../lib/media";
import { Chips } from "../../ui/Chips";
import { Sentence } from "../../ui/Sentence";
import { bankOf } from "./bank";
import styles from "./mock.module.css";
import type { Paper } from "./paper";

export function Match({
  paper,
  items,
  answers,
  onPick,
}: {
  paper: Paper;
  items: TestItem[];
  answers: Readonly<Record<string, string>>;
  onPick: (item: TestItem, letter: string | null) => void;
}) {
  const [first] = items;
  if (!first) return null;
  const bank = bankOf(paper, first);
  const pinyin = first.showPinyin === "all";
  const letters = bank.map(({ letter }) => [letter, letter] as const);
  return (
    <>
      <ul aria-label="Choices" className={styles.bank}>
        {bank.map(({ letter, image, word, tokensWithPinyin }) => (
          <li key={letter} className={styles.card}>
            <div className={styles.entry}>
              <span className={styles.letter}>{letter}</span>
              {image ? (
                <img src={imageUrl(image)} alt="" />
              ) : (
                <Sentence
                  hanzi={
                    word ??
                    tokensWithPinyin?.map((token) => token.hanzi).join("") ??
                    ""
                  }
                  tokens={tokensWithPinyin ?? null}
                  pinyin={pinyin}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      {items.map((item) => {
        const chosen = answers[item.itemId];
        const { hanzi, tokensWithPinyin } = item.prompt;
        const entry = bank.find(({ letter }) => letter === chosen);
        return (
          <section key={item.itemId} className={styles.card}>
            <h2 className={styles.number}>第 {item.itemNumber} 题</h2>
            {hanzi && (
              <Sentence
                hanzi={hanzi}
                tokens={tokensWithPinyin}
                pinyin={pinyin}
                {...(entry?.word
                  ? { filled: { word: entry.word, pinyin: null } }
                  : {})}
              />
            )}
            <div className={styles.letters}>
              <Chips
                label={`Answer to question ${String(item.itemNumber)}`}
                options={letters}
                value={chosen ?? null}
                // The one already picked takes the answer back.
                onPick={(letter) => {
                  onPick(item, letter === chosen ? null : letter);
                }}
              />
            </div>
          </section>
        );
      })}
    </>
  );
}
