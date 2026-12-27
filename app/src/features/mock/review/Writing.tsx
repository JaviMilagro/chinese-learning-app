// The AI's feedback on each written sentence of a mock, at
// /test/mock/results/:id/writing (docs/test-me.md §8;
// design/TestMeWritingFeedback.dc.html). Its scores are estimates.

import { useCallback } from "react";
import { useWritingSubmissions } from "../../../data/functions";
import { useRouting } from "../../../data/missed";
import type { TestResult } from "../../../data/results";
import type { TestItem } from "../../../lib/content-types";
import { byId } from "../../../lib/levels";
import { scoreTone, toneVariables } from "../../../lib/theme";
import { wordsOfLevel } from "../../../lib/words";
import { Disclosure } from "../../../ui/Disclosure";
import { Loading } from "../../../ui/Loading";
import { RouteButton } from "../../../ui/RouteButton";
import { useLoaded } from "../../../ui/WhenRead";
import { loadPaper } from "../papers";
import { isMarked, type Feedback, type Suggested } from "./feedback";
import { ResultScreen } from "./ResultScreen";
import styles from "./writing.module.css";

// A word as the lists compare their readings.
const said = (pinyin: string) => pinyin.replaceAll(" ", "").toLowerCase();

// The card of a suggested word, where it has one.
async function cardOf({ word, pinyin, level }: Suggested) {
  try {
    const cards = await wordsOfLevel(level);
    return cards.find(
      (card) => card.word === word && said(card.pinyin) === said(pinyin),
    )?.id;
  } catch {
    // Above HSK 3 there are no cards, and a list not fetched offers no button.
    return undefined;
  }
}

function Words({ words }: { words: readonly Suggested[] }) {
  const { sent, send } = useRouting();
  const load = useCallback(() => Promise.all(words.map(cardOf)), [words]);
  const cards = useLoaded(load);
  return (
    <ul className={styles.words}>
      {words.map((suggested, i) => {
        const card = Array.isArray(cards) ? cards[i] : undefined;
        // As a missed question whose place is Vocabulary (data/missed.ts).
        const item = card
          ? ({
              itemId: card,
              level: suggested.level,
              review: { destination: "vocabulary", vocabWordId: card },
            } as TestItem)
          : undefined;
        return (
          <li key={suggested.word}>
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
  return (
    <>
      {correctedText && correctedText !== answer && (
        <>
          <h3>Polished version</h3>
          <p lang="zh-CN" className={styles.chinese}>
            {correctedText}
          </p>
        </>
      )}
      {edits.length > 0 && (
        <ul className={styles.edits}>
          {edits.map((edit, i) => (
            <li key={i}>
              <p lang="zh-CN" className={styles.chinese}>
                {edit.original || "(nothing)"} → {edit.corrected || "(nothing)"}
              </p>
              <p>{edit.reason}</p>
            </li>
          ))}
        </ul>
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
          <Words words={suggestedVocab} />
        </>
      )}
    </>
  );
}

function Sentences({ result }: { result: TestResult }) {
  const { id, level, formId } = result;
  const submissions = useWritingSubmissions(id);
  const load = useCallback(
    async () => (formId ? (await loadPaper(formId))?.form.items : undefined),
    [formId],
  );
  // Without the paper the word each sentence was to use is left out.
  const paper = useLoaded(load);
  if (!submissions) return <Loading />;
  if (submissions.length === 0)
    return <p>There is no written sentence to give feedback on.</p>;
  const inOrder = submissions.toSorted((a, b) =>
    a.itemId.localeCompare(b.itemId, "en", { numeric: true }),
  );
  return (
    <ul className={styles.list}>
      {inOrder.map(({ itemId, answerText, feedback }, i) => {
        const word = Array.isArray(paper)
          ? paper.find((item) => item.itemId === itemId)?.prompt.givenWord
          : undefined;
        const marked = isMarked(feedback) ? feedback : undefined;
        return (
          <li key={itemId} className={styles.sentence}>
            <div className={styles.head}>
              <h2>Sentence {i + 1}</h2>
              {marked && (
                <span
                  className={styles.score}
                  style={toneVariables(
                    scoreTone(marked.estimatedScore, byId(level).exam),
                  )}
                >
                  Estimated {marked.estimatedScore} / 100
                </span>
              )}
            </div>
            {word && (
              <p>
                Word to use: <span lang="zh-CN">{word}</span>
                {marked?.requiredWordUsed === false &&
                  " · not in your sentence"}
              </p>
            )}
            <h3>Your sentence</h3>
            <p lang="zh-CN" className={styles.chinese}>
              {answerText}
            </p>
            {marked ? (
              <Marks feedback={marked} answer={answerText} level={level} />
            ) : (
              <p>Not marked yet.</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Writing() {
  return (
    <ResultScreen title="Writing feedback">
      {(result) => <Sentences result={result} />}
    </ResultScreen>
  );
}
