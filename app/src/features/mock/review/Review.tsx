// What a mock's questions with one right answer missed, each with its
// explanation and the way to where it belongs, at /test/mock/results/:id/review
// (docs/test-me.md §5.4, §10).

import { useCallback } from "react";
import { useCardLevels, useRouting } from "../../../data/missed";
import type { TestResult } from "../../../data/results";
import type { TestItem } from "../../../lib/content-types";
import { plural } from "../../../lib/format";
import { headwordOf, underHeadword } from "../../../lib/headword";
import { Button } from "../../../ui/Button";
import { RouteButton } from "../../../ui/RouteButton";
import { useLoaded, WhenRead } from "../../../ui/WhenRead";
import { loadPaper } from "../papers";
import { partName } from "../results/partNames";
import { ResultScreen } from "./ResultScreen";
import styles from "./review.module.css";

function Items({
  result,
  items,
}: {
  result: TestResult;
  // The paper's, none if the app no longer has the paper.
  items: readonly TestItem[];
}) {
  const { sent, send } = useRouting();
  useCardLevels(result.level);
  const found = result.missed.flatMap(({ itemId, answer }) => {
    const item = items.find((one) => one.itemId === itemId);
    return item ? [{ item, blank: answer === null }] : [];
  });
  const gone = result.missed.length - found.length;
  // The retest list does not take a mock's misses yet.
  const cards = found
    .map(({ item }) => item)
    .filter((item) => item.review.destination !== "retest");
  const left = cards.filter((item) => !sent(item));
  if (result.missed.length === 0) return <p>No questions missed.</p>;
  return (
    <>
      <h2 className={styles.count}>Items missed · {result.missed.length}</h2>
      <ul className={styles.list}>
        {found.map(({ item, blank }) => {
          const { word, pinyin } = headwordOf(item);
          const explanation = underHeadword(
            item.review.oneLineExplanation,
            word,
            pinyin,
          );
          const where = `${partName(result.level, item.part)} · Question ${String(item.itemNumber)}`;
          return (
            <li key={item.itemId} className={styles.item}>
              <p className={styles.where}>
                {where}
                {blank && " · Left blank"}
              </p>
              {(word || pinyin) && (
                <p>
                  <strong lang="zh-CN">{word}</strong>{" "}
                  <span className={styles.pinyin} lang="zh-Latn">
                    {pinyin}
                  </span>
                </p>
              )}
              {explanation && <p>{explanation}</p>}
              {item.review.destination !== "retest" && (
                <RouteButton
                  dest={item.review.destination}
                  sent={sent(item)}
                  what={word || where}
                  onSend={() => void send([item])}
                />
              )}
            </li>
          );
        })}
      </ul>
      {gone > 0 && (
        <p>
          {plural(gone, "question")} {gone === 1 ? "is" : "are"} no longer
          available.
        </p>
      )}
      {cards.length > 0 && (
        // Of the Dock's list, so that it is kept above the docked button.
        <div className={styles.all}>
          <Button
            variant="secondary"
            // Not `disabled`, which would drop the focus.
            unavailable={left.length === 0}
            onClick={(clicks) => {
              if (clicks < 2 && left.length > 0) void send(left);
            }}
          >
            {left.length > 0 ? "Save missed words" : "Missed words saved ✓"}
          </Button>
        </div>
      )}
    </>
  );
}

function Missed({ result }: { result: TestResult }) {
  const { formId } = result;
  const load = useCallback(
    async () => (formId ? ((await loadPaper(formId))?.form.items ?? []) : []),
    [formId],
  );
  return (
    <WhenRead
      value={useLoaded(load)}
      failure="The questions could not be loaded."
    >
      {(items) => <Items result={result} items={items} />}
    </WhenRead>
  );
}

export function Review() {
  return (
    <ResultScreen title="Missed items">
      {(result) => <Missed result={result} />}
    </ResultScreen>
  );
}
