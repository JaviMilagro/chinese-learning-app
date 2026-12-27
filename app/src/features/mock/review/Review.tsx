// What a mock's questions with one right answer missed, by section, each with
// its explanation and the way to where it belongs, at
// /test/mock/results/:id/review (docs/test-me.md §5.4, §7).

import { useCallback } from "react";
import { useCardLevels, useRouting } from "../../../data/missed";
import type { TestResult } from "../../../data/results";
import { SaveAll, Unavailable } from "../../../ui/Missed";
import { useLoaded, WhenRead } from "../../../ui/WhenRead";
import { stimulusOf } from "../bank";
import type { Paper } from "../paper";
import { loadPaper } from "../papers";
import { SECTIONS } from "../results/partNames";
import { Miss } from "./Miss";
import { ResultScreen } from "./ResultScreen";
import styles from "./review.module.css";

function Items({
  result,
  paper,
}: {
  result: TestResult;
  // Null if the app no longer has the paper.
  paper: Paper | null;
}) {
  const { sent, send } = useRouting();
  useCardLevels(result.level);
  const found = result.missed.flatMap(({ itemId, answer }) => {
    const item = paper?.form.items.find((one) => one.itemId === itemId);
    return paper && item
      ? [{ item, answer, stimulus: stimulusOf(paper, item) }]
      : [];
  });
  // Words and characters: a question of the retest list is added by its own
  // button.
  const cards = found
    .map(({ item }) => item)
    .filter((item) => item.review.destination !== "retest");
  const left = cards.filter((item) => !sent(item));
  if (result.missed.length === 0) return <p>No questions missed.</p>;
  return (
    <>
      {cards.length > 0 && (
        <SaveAll
          left={left.length}
          label="Save missed words"
          done="Missed words saved ✓"
          onSave={() => void send(left)}
        />
      )}
      {["L", "R", "W"].map((letter) => {
        const rows = found.filter(({ item }) => item.part.startsWith(letter));
        if (rows.length === 0) return null;
        return (
          <section key={letter}>
            <h2 className={styles.count}>
              {SECTIONS[letter]} · {rows.length} missed
            </h2>
            <ul className={styles.list}>
              {rows.map(({ item, answer, stimulus }) => (
                <Miss
                  key={item.itemId}
                  item={item}
                  stimulus={stimulus}
                  level={result.level}
                  answer={answer}
                  sent={sent(item)}
                  onSend={() => void send([item])}
                />
              ))}
            </ul>
          </section>
        );
      })}
      <Unavailable count={result.missed.length - found.length} />
    </>
  );
}

function Missed({ result }: { result: TestResult }) {
  const { formId } = result;
  const load = useCallback(
    async () => (formId ? ((await loadPaper(formId)) ?? null) : null),
    [formId],
  );
  return (
    <WhenRead
      value={useLoaded(load)}
      failure="The questions could not be loaded."
    >
      {(paper) => <Items result={result} paper={paper} />}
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
