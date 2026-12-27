// One question a mock missed: closed, its number and the right answer; opened,
// what was asked, what was answered and why.

import type { MockStimulus, TestItem } from "../../../lib/content-types";
import { audioUrl } from "../../../lib/audio";
import { headwordOf, underHeadword } from "../../../lib/headword";
import { imageUrl } from "../../../lib/media";
import { AudioButton } from "../../../ui/AudioButton";
import { Disclosure } from "../../../ui/Disclosure";
import { RouteButton } from "../../../ui/RouteButton";
import { Sentence } from "../../../ui/Sentence";
import { partName } from "../results/partNames";
import { givenAnswer, rightAnswer, type Shown } from "./answers";
import styles from "./review.module.css";

function Said({ shown }: { shown: Shown }) {
  if (shown.image)
    return (
      <img
        className={styles.picture}
        src={imageUrl(shown.image)}
        alt={shown.alt ?? "Picture"}
      />
    );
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

// What was asked, as far as the paper has it.
function Asked({
  item,
  stimulus,
}: {
  item: TestItem;
  stimulus: MockStimulus | undefined;
}) {
  const { hanzi, tokensWithPinyin, image, alt, tiles } = item.prompt;
  // A recording two questions share, then the question of this one.
  const heard = [
    { audio: stimulus?.audio, label: "the recording" },
    { audio: item.audio, label: "the question" },
  ].flatMap(({ audio, label }) => (audio ? [{ ...audio, label }] : []));
  const passage = stimulus?.passage;
  const { transcriptPinyin } = item.review;
  // With two recordings, the second's pinyin is what starts at "Wèn: ".
  const spelt =
    heard.length > 1
      ? transcriptPinyin?.split(/\s*(?=Wèn: )/)
      : [transcriptPinyin];
  return (
    <>
      {heard.map(({ script, path, label }, i) => (
        <div key={label} className={styles.heard}>
          <p lang="zh-CN" className={styles.chinese}>
            {script}
          </p>
          {spelt?.[i] && (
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
            <span className={styles.right}>
              Right answer: <Said shown={right} />
            </span>
          </span>
        }
      >
        <Asked item={item} stimulus={stimulus} />
        {given !== undefined && (
          <p>Your answer: {given ? <Said shown={given} /> : "not right"}</p>
        )}
        {explanation && <p>{explanation}</p>}
        {/* The retest list does not take a mock's misses yet. */}
        {destination !== "retest" && (
          <RouteButton
            dest={destination}
            sent={sent}
            what={headwordOf(item).word}
            onSend={onSend}
          />
        )}
      </Disclosure>
    </li>
  );
}
