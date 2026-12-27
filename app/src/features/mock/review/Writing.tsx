// The AI's feedback on each written sentence of a mock, at
// /test/mock/results/:id/writing (docs/test-me.md §8;
// design/TestMeWritingFeedback.dc.html). Its scores are estimates.

import { useCallback, useId, useMemo } from "react";
import { useWritingSubmissions } from "../../../data/functions";
import { useRouting } from "../../../data/missed";
import type { TestResult } from "../../../data/results";
import { byId } from "../../../lib/levels";
import { scoreTone, toneVariables } from "../../../lib/theme";
import { imageUrl } from "../../../lib/media";
import { findWord } from "../../../lib/words";
import { Disclosure } from "../../../ui/Disclosure";
import { Loading } from "../../../ui/Loading";
import { RouteButton } from "../../../ui/RouteButton";
import { useLoaded, WhenRead } from "../../../ui/WhenRead";
import { loadPaper } from "../papers";
import { isMarked, type Feedback, type Suggested } from "./feedback";
import { ResultScreen } from "./ResultScreen";
import styles from "./writing.module.css";

// The card of a suggested word, where it has one. A list not fetched offers no
// button.
const cardOf = ({ word, pinyin, level }: Suggested) =>
  findWord(`${word}|${pinyin}`, level).then(
    (card) => card?.id,
    () => undefined,
  );

const reading = ({ word, pinyin }: Suggested) => `${word}|${pinyin}`;

// The words come as one string, so that they are what was read before as long as
// they say the same: a save makes the sentences be read again, as new arrays, and
// the button pressed must stay.
function Words({ said }: { said: string }) {
  const { sent, send } = useRouting();
  // A word suggested twice has one row.
  const once = useMemo(() => {
    const words = JSON.parse(said) as Suggested[];
    return [...new Map(words.map((one) => [reading(one), one])).values()];
  }, [said]);
  const load = useCallback(() => Promise.all(once.map(cardOf)), [once]);
  const cards = useLoaded(load);
  return (
    <ul className={styles.words}>
      {once.map((suggested, i) => {
        const card = Array.isArray(cards) ? cards[i] : undefined;
        // As a missed question whose place is Vocabulary (data/missed.ts).
        const item = card
          ? {
              itemId: card,
              level: suggested.level,
              review: {
                destination: "vocabulary" as const,
                vocabWordId: card,
                targetChar: null,
              },
            }
          : undefined;
        return (
          <li key={reading(suggested)}>
            <p>
              <strong lang="zh-CN">{suggested.word}</strong>{" "}
              <span className={styles.pinyin} lang="zh-Latn">
                {suggested.pinyin}
              </span>{" "}
              {suggested.meanings.join(", ")}
            </p>
            {item && (
              <RouteButton
                dest="vocabulary"
                sent={sent(item)}
                what={suggested.word}
                onSend={() => void send([item])}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

// One side of a change.
const Part = ({ text }: { text: string }) =>
  text ? <span lang="zh-CN">{text}</span> : "(nothing)";

function Marks({
  feedback,
  answer,
  level,
}: {
  feedback: Feedback;
  answer: string;
  level: number;
}) {
  const { correctedText, edits, criteria, suggestedVocab } = feedback;
  const changes = useId();
  return (
    <>
      {correctedText !== answer && (
        <>
          <h3>Polished version</h3>
          <p lang="zh-CN" className={styles.chinese}>
            {correctedText}
          </p>
        </>
      )}
      {edits.length > 0 && (
        <>
          <h3 id={changes}>What changed</h3>
          <ul className={styles.edits} aria-labelledby={changes}>
            {edits.map((edit, i) => (
              <li key={i}>
                <p className={styles.chinese}>
                  <Part text={edit.original} /> → <Part text={edit.corrected} />
                </p>
                <p>{edit.reason}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      <Disclosure label="Score breakdown" plain>
        <ul className={styles.criteria}>
          {criteria.map((one) => (
            <li
              key={one.id}
              style={toneVariables(
                scoreTone((100 * one.score) / one.max, byId(level).exam),
              )}
            >
              <span>{one.label}</span>{" "}
              <span className={styles.value}>
                {one.score} / {one.max}
              </span>
              {one.note && <p>{one.note}</p>}
            </li>
          ))}
        </ul>
      </Disclosure>
      {suggestedVocab.length > 0 && (
        <>
          <h3>Words to learn</h3>
          <Words said={JSON.stringify(suggestedVocab)} />
        </>
      )}
    </>
  );
}

// The number of a sentence in its part: the end of its item's id.
const numberOf = (itemId: string) =>
  Number(itemId.slice(itemId.lastIndexOf("/") + 1));

function Sentence({
  itemId,
  word,
  photo,
  written,
  level,
}: {
  itemId: string;
  // The word it was to use, where the paper is known.
  word: string | null | undefined;
  // What it was to be about, likewise.
  photo: { image: string; alt: string } | undefined;
  // Undefined when left blank: nothing was stored.
  written: { answerText: string; feedback: unknown } | undefined;
  level: number;
}) {
  const marked = isMarked(written?.feedback) ? written.feedback : undefined;
  const unused = marked?.requiredWordUsed === false;
  return (
    <li className={styles.sentence}>
      <div className={styles.head}>
        <h2>Sentence {numberOf(itemId)}</h2>
        {marked && (
          <span
            className={styles.score}
            style={toneVariables(
              scoreTone(marked.estimatedScore, byId(level).exam),
            )}
          >
            {marked.estimatedScore} / 100
          </span>
        )}
      </div>
      {word ? (
        <p>
          Word to use: <span lang="zh-CN">{word}</span>
          {unused && " · not in your sentence"}
        </p>
      ) : (
        unused && <p>The word to use is not in your sentence.</p>
      )}
      {/* A sentence left blank is a short card, without its picture. */}
      {written ? (
        <>
          <div className={styles.about}>
            {photo && <img src={imageUrl(photo.image)} alt={photo.alt} />}
            <div>
              <h3>Your sentence</h3>
              <p lang="zh-CN" className={styles.chinese}>
                {written.answerText}
              </p>
            </div>
          </div>
          {marked ? (
            <Marks
              feedback={marked}
              answer={written.answerText}
              level={level}
            />
          ) : (
            <p>Not marked yet.</p>
          )}
        </>
      ) : (
        <p>Left blank</p>
      )}
    </li>
  );
}

function Sentences({ result }: { result: TestResult }) {
  const { id, level, formId } = result;
  const submissions = useWritingSubmissions(id);
  // None if the app no longer has the paper.
  const load = useCallback(async () => {
    const paper = formId ? await loadPaper(formId) : undefined;
    return (
      paper?.form.items.filter(
        (item) => item.type === "write_photo_sentence",
      ) ?? []
    );
  }, [formId]);
  const asked = useLoaded(load);
  if (!submissions) return <Loading />;
  return (
    <WhenRead value={asked} failure="The questions could not be loaded.">
      {(items) => {
        // A sentence left blank is only in the paper.
        const ids = new Set([
          ...items.map((item) => item.itemId),
          ...submissions.map((one) => one.itemId),
        ]);
        if (ids.size === 0)
          return <p>There is no written sentence to give feedback on.</p>;
        return (
          <>
            {/* Said once for every score under it. */}
            {submissions.some((one) => isMarked(one.feedback)) && (
              <p className={styles.estimated}>Estimated scores</p>
            )}
            <ul className={styles.list}>
              {[...ids]
                .sort((a, b) => numberOf(a) - numberOf(b))
                .map((itemId) => {
                  const prompt = items.find(
                    (item) => item.itemId === itemId,
                  )?.prompt;
                  return (
                    <Sentence
                      key={itemId}
                      itemId={itemId}
                      word={prompt?.givenWord}
                      photo={
                        prompt?.image
                          ? { image: prompt.image, alt: prompt.alt ?? "" }
                          : undefined
                      }
                      written={submissions.find((one) => one.itemId === itemId)}
                      level={level}
                    />
                  );
                })}
            </ul>
          </>
        );
      }}
    </WhenRead>
  );
}

export function Writing() {
  return (
    <ResultScreen title="Writing feedback">
      {(result) => <Sentences result={result} />}
    </ResultScreen>
  );
}
