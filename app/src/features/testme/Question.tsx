// One question, then its explanation (docs/test-me.md §5.2, §5.6).

import { Fragment, useEffect, useRef, useState } from "react";
import { useRouting } from "../../data/missed";
import type { MockStimulus, TestItem } from "../../lib/content-types";
import { audioUrl } from "../../lib/audio";
import { imageUrl } from "../../lib/media";
import { pinyinByRecording } from "../../lib/pinyin";
import { answerTone, toneVariables } from "../../lib/theme";
import { AudioButton } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import { QuizOption } from "../../ui/QuizOption";
import { RouteButton } from "../../ui/RouteButton";
import { Sentence } from "../../ui/Sentence";
import { WriteChar } from "../../ui/WriteChar";
import { Order } from "./Order";
import { isRight, type Answer } from "./quizRound";
import styles from "./quiz.module.css";

const INSTRUCTIONS: Partial<Record<TestItem["type"], string>> = {
  listen_pic_choice: "Listen, then pick the picture",
  listen_pic_match: "Listen, then pick the picture",
  read_pic_match: "Pick the picture that fits",
  read_reply_match: "Pick the reply",
  read_word_bank: "Pick the word that fits",
  read_word_meaning: "What does it mean?",
  read_meaning_word: "Pick the word",
  read_word_pinyin: "How is it read?",
  listen_word_pinyin: "Pick the pinyin you hear",
  read_gap_choice: "Pick the word that fits",
  read_connector_gap: "Pick the word that fits",
  read_star_mcq: "Read, then answer",
  listen_q_reply: "Listen, then pick the reply",
  listen_text_choice: "Listen, then answer",
  order_words: "Put the words in order",
  write_char_pinyin: "Write the missing character",
};

function Options({
  item,
  answer,
  onAnswer,
}: {
  item: TestItem;
  answer: Answer | undefined;
  onAnswer: (answer: Answer) => void;
}) {
  const answered = answer !== undefined;
  return (
    <div role="group" aria-label="Answer choices" className={styles.options}>
      {item.options.map((option) => {
        const { key, word, pinyin, meaning } = option;
        const right = key === item.answer.correctKey;
        const chosen = answer === key;
        return (
          <QuizOption
            key={key}
            letter={key}
            // A word, else a reading, else a meaning (docs/test-me.md §5.6).
            // A picture is said by what it shows.
            text={
              option.image
                ? (option.alt ?? "Picture")
                : (word ?? pinyin ?? meaning ?? "")
            }
            {...(option.image ? { image: imageUrl(option.image) } : {})}
            chinese={word !== null}
            pinyin={
              word !== null && (item.showPinyin === "all" || answered)
                ? (pinyin ?? undefined)
                : undefined
            }
            // Several meanings give the answer away (docs/test-me.md §5.6).
            meta={
              answered && word !== null ? (meaning ?? undefined) : undefined
            }
            chosen={chosen}
            skipped={answer === null}
            mark={
              !answered
                ? undefined
                : right
                  ? "correct"
                  : chosen
                    ? "wrong"
                    : undefined
            }
            onPick={
              answered
                ? undefined
                : () => {
                    onAnswer(key);
                  }
            }
          />
        );
      })}
    </div>
  );
}

// Why, after the answer.
function Explanation({ item, answer }: { item: TestItem; answer: Answer }) {
  const right = isRight(item, answer);
  const { sent, send } = useRouting();
  const why = item.options.find((option) => option.key === answer)?.why;
  return (
    <section
      className={styles.explanation}
      style={toneVariables(answerTone[right ? "correct" : "wrong"])}
    >
      <span className={styles.verdict}>
        {right ? "Correct" : answer === null ? "The answer" : "Not quite"}
      </span>
      {why && <p>{why}</p>}
      {item.review.oneLineExplanation && (
        <p>{item.review.oneLineExplanation}</p>
      )}
      {!right && (
        <div className={styles.route}>
          <RouteButton
            dest={item.review.destination}
            sent={sent(item)}
            onSend={() => void send([item])}
          />
        </div>
      )}
    </section>
  );
}

export function Question({
  item,
  stimulus,
  answer,
  onAnswer,
  next,
  onNext,
}: {
  item: TestItem;
  stimulus: MockStimulus | undefined;
  // Undefined until answered.
  answer: Answer | undefined;
  onAnswer: (answer: Answer) => void;
  // What the button after the answer says.
  next: string;
  onNext: () => void;
}) {
  const heading = useScreenHeading("Quick Quiz");
  const [placed, setPlaced] = useState<readonly number[]>(() =>
    typeof answer === "object" && answer ? answer : [],
  );
  const answered = answer !== undefined;
  // "Check word order" goes once pressed, and takes the focus with it. Only
  // then is the focus moved: a browser that does not focus a tapped button, as
  // Safari, would scroll an ordinary question off the screen.
  const checked = useRef(false);
  const onward = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (answered && checked.current) onward.current?.focus();
  }, [answered]);
  const audio = stimulus?.audio;
  // A quiz question has one recording. A mock's may have the spoken question
  // after it.
  const heard = [
    { audio, label: "the recording" },
    { audio: item.audio, label: "the question" },
  ].flatMap((one) => (one.audio ? [{ ...one.audio, label: one.label }] : []));
  const passage = stimulus?.passage;
  const { prompt, showPinyin, type } = item;
  const pinyin = showPinyin === "all" || answered;
  const right = item.options.find((o) => o.key === item.answer.correctKey);
  const tiles = prompt.tiles;
  // The character to draw, where that is the question.
  const target =
    type === "write_char_pinyin" ? item.answer.targetChar : undefined;
  const reading = item.review.transcriptPinyin;
  const spelt = pinyinByRecording(reading, heard.length);
  return (
    <>
      <section className={styles.card}>
        <h1 ref={heading} tabIndex={-1} className={styles.instruction}>
          {INSTRUCTIONS[type] ?? "Answer"}
        </h1>
        {heard.map(
          ({ path, label }) =>
            path && (
              <div key={label} className={styles.audio}>
                <AudioButton src={audioUrl(path)} label={label} />
                <AudioButton src={audioUrl(path)} label={label} slow />
              </div>
            ),
        )}
        {passage && (
          <Sentence
            hanzi={passage.hanzi}
            tokens={passage.tokensWithPinyin}
            pinyin={pinyin}
          />
        )}
        {prompt.english && <p className={styles.english}>{prompt.english}</p>}
        {prompt.hanzi && (
          <Sentence
            hanzi={prompt.hanzi}
            tokens={prompt.tokensWithPinyin}
            pinyin={pinyin}
            gapPinyin={target ? prompt.gapPinyin : undefined}
            filled={
              answered && (target ?? right?.word)
                ? {
                    word: target ?? right?.word ?? "",
                    pinyin: right?.pinyin ?? null,
                  }
                : undefined
            }
          />
        )}
        {/* What was said, and how a sentence without pinyin is read. */}
        {answered && (audio || (showPinyin !== "all" && reading)) && (
          <div className={styles.reveal}>
            {heard.map(({ script, label }, i) => (
              <Fragment key={label}>
                <p lang="zh-CN">{script}</p>
                {spelt[i] && <p lang="zh-Latn">{spelt[i]}</p>}
              </Fragment>
            ))}
            {heard.length === 0 && reading && <p lang="zh-Latn">{reading}</p>}
          </div>
        )}
      </section>
      {target ? (
        <WriteChar
          target={target}
          answered={answered}
          tellsWrong
          onAnswer={onAnswer}
        />
      ) : tiles ? (
        <Order
          item={item}
          placed={placed}
          onPlace={setPlaced}
          answer={answer}
        />
      ) : (
        <Options item={item} answer={answer} onAnswer={onAnswer} />
      )}
      {answered && <Explanation item={item} answer={answer} />}
      <div className={styles.foot}>
        {tiles && !answered && (
          <Button
            disabled={placed.length < tiles.length}
            onClick={(clicks) => {
              if (clicks >= 2) return;
              checked.current = true;
              onAnswer(placed);
            }}
          >
            Check word order
          </Button>
        )}
        {answered ? (
          <Button
            ref={onward}
            onClick={(clicks) => {
              // The second click of a double tap would skip what comes next.
              if (clicks < 2) onNext();
            }}
          >
            {next}
          </Button>
        ) : (
          <Button
            variant="neutral"
            onClick={(clicks) => {
              if (clicks < 2) onAnswer(null);
            }}
          >
            {audio ? "I didn’t catch it" : "I’m not sure"} — show explanation
          </Button>
        )}
      </div>
    </>
  );
}
