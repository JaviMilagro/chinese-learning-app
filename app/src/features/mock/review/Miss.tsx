// One question a mock missed: closed, its number and the right answer; opened,
// what was asked, what was answered and why.

import { useState } from "react";
import type { MockStimulus, TestItem } from "../../../lib/content-types";
import { audioUrl, recordingsOf } from "../../../lib/audio";
import { headwordOf, underHeadword } from "../../../lib/headword";
import { imageUrl } from "../../../lib/media";
import { pinyinByRecording } from "../../../lib/pinyin";
import { answerTone, toneVariables } from "../../../lib/theme";
import { AudioButton } from "../../../ui/AudioButton";
import { Disclosure } from "../../../ui/Disclosure";
import { RouteButton } from "../../../ui/RouteButton";
import { Sentence } from "../../../ui/Sentence";
import { partName } from "../results/partNames";
import { givenAnswer, rightAnswer, type Shown } from "./answers";
import styles from "./review.module.css";

function Said({ shown }: { shown: Shown }) {
  // A picture that does not load is said in words, as any other answer is.
  const [broken, setBroken] = useState(false);
  if (shown.image) {
    const alt = shown.alt ?? "Picture";
    return broken ? (
      <span>{alt}</span>
    ) : (
      <img
        className={styles.picture}
        src={imageUrl(shown.image)}
        alt={alt}
        onError={() => {
          setBroken(true);
        }}
      />
    );
  }
  return (
    <>
      <span lang="zh-CN" className={styles.chinese}>
        {shown.word}
      </span>
      {shown.pinyin && (
        <>
          {" "}
          <span lang="zh-Latn" className={styles.pinyin}>
            {shown.pinyin}
          </span>
        </>
      )}
      {shown.of && (
        <>
          {" in "}
          <Said shown={shown.of} />
        </>
      )}
    </>
  );
}

// Answers that are pictures of the question's own are all shown, since an
// explanation may speak of any of them. Each says in words what it was.
function Pictures({
  pictures,
  right,
  given,
}: {
  pictures: readonly { key: string; image: string; alt: string }[];
  right: string | null;
  given: string | null;
}) {
  return (
    <ul className={styles.pictures}>
      {pictures.map(({ key, image, alt }) => {
        const mark =
          key === right
            ? ({ tone: "correct", says: "Right answer" } as const)
            : key === given
              ? ({ tone: "wrong", says: "Your answer" } as const)
              : undefined;
        return (
          <li key={key} style={mark && toneVariables(answerTone[mark.tone])}>
            <img src={imageUrl(image)} alt={alt} />
            {mark && <span>{mark.says}</span>}
          </li>
        );
      })}
    </ul>
  );
}

// What was asked, as far as the paper has it.
function Asked({
  item,
  stimulus,
}: {
  item: TestItem;
  stimulus: MockStimulus | undefined;
}) {
  const { hanzi, tokensWithPinyin, image, alt, tiles } = item.prompt;
  const heard = recordingsOf(stimulus?.audio, item.audio);
  const passage = stimulus?.passage;
  const spelt = pinyinByRecording(item.review.transcriptPinyin, heard.length);
  return (
    <>
      {heard.map(({ script, path, label }, i) => (
        <div key={label} className={styles.heard}>
          <p lang="zh-CN" className={styles.chinese}>
            {script}
          </p>
          {spelt[i] && (
            <p lang="zh-Latn" className={styles.pinyin}>
              {spelt[i]}
            </p>
          )}
          {path && <AudioButton src={audioUrl(path)} label={label} small />}
        </div>
      ))}
      {passage && (
        <Sentence
          hanzi={passage.hanzi}
          tokens={passage.tokensWithPinyin}
          pinyin
        />
      )}
      {hanzi && <Sentence hanzi={hanzi} tokens={tokensWithPinyin} pinyin />}
      {image && (
        <img
          className={styles.asked}
          src={imageUrl(image)}
          alt={alt ?? "Picture"}
        />
      )}
      {tiles && (
        <p lang="zh-CN" className={styles.chinese}>
          {tiles.map((tile) => tile.hanzi).join(" / ")}
        </p>
      )}
    </>
  );
}

export function Miss({
  item,
  stimulus,
  level,
  answer,
  sent,
  onSend,
}: {
  item: TestItem;
  stimulus: MockStimulus | undefined;
  level: number;
  // Null when left blank.
  answer: string | null;
  sent: boolean;
  onSend: () => void;
}) {
  const bank = stimulus?.bank ?? [];
  const right = rightAnswer(item, bank);
  const given = answer === null ? undefined : givenAnswer(item, bank, answer);
  // "Listening · replies" under the heading "Listening" is "replies".
  const part = partName(level, item.part).split(" · ")[1];
  const explanation = underHeadword(
    item.review.oneLineExplanation,
    right.word,
    right.pinyin,
  );
  const { destination } = item.review;
  const pictures = item.options.flatMap(({ key, image, alt }) =>
    image ? [{ key, image, alt: alt ?? "Picture" }] : [],
  );
  return (
    <li className={styles.item}>
      <Disclosure
        plain
        label={
          <span className={styles.summary}>
            <span className={styles.where}>
              Question {item.itemNumber}
              {part && ` · ${part}`}
              {answer === null && " · Left blank"}
            </span>{" "}
            {/* Open, the row of pictures below says it. */}
            <span
              className={pictures.length > 0 ? styles.closedOnly : styles.right}
            >
              {/* A closed row shows a picture without the words for it. */}
              <span className={right.image ? styles.spoken : undefined}>
                Right answer:
              </span>{" "}
              <Said shown={right} />
            </span>
          </span>
        }
      >
        <Asked item={item} stimulus={stimulus} />
        {pictures.length > 0 ? (
          <Pictures
            pictures={pictures}
            right={item.answer.correctKey}
            given={answer}
          />
        ) : (
          given !== undefined && (
            <p>Your answer: {given ? <Said shown={given} /> : "not right"}</p>
          )
        )}
        {explanation && <p>{explanation}</p>}
        <RouteButton
          dest={destination}
          sent={sent}
          // A question of the retest list is not one word: its number names it.
          what={
            destination === "retest"
              ? `question ${String(item.itemNumber)}`
              : headwordOf(item).word
          }
          onSend={onSend}
        />
      </Disclosure>
    </li>
  );
}
