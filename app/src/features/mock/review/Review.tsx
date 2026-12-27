// What a mock's questions with one right answer missed, by section, each with
// its explanation and the way to where it belongs, at
// /test/mock/results/:id/review (docs/test-me.md §5.4, §7).

import { useCallback } from "react";
import { Navigate, useParams } from "react-router";
import { useMockResult } from "../../../data/functions";
import { useCardLevels, useRouting } from "../../../data/missed";
import type { TestResult } from "../../../data/results";
import { byId } from "../../../lib/levels";
import { Button } from "../../../ui/Button";
import { Dock } from "../../../ui/Dock";
import { Loading } from "../../../ui/Loading";
import { SaveAll, Unavailable } from "../../../ui/Missed";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { SectionBackground } from "../../../ui/SectionBackground";
import { useLeave } from "../../../ui/useLeave";
import { useLoaded, WhenRead } from "../../../ui/WhenRead";
import { stimulusOf } from "../bank";
import type { Paper } from "../paper";
import { loadPaper } from "../papers";
import { SECTIONS } from "../results/partNames";
import { Miss } from "./Miss";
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
  // The retest list does not take a mock's misses yet.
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

function Found({ id }: { id: string }) {
  const result = useMockResult(id);
  const report = `/test/mock/results/${id}`;
  const leave = useLeave(report);
  const found = typeof result === "object" && result ? result : null;
  const formId = found?.formId;
  const load = useCallback(
    async () => (formId ? ((await loadPaper(formId)) ?? null) : null),
    [formId],
  );
  const paper = useLoaded(load);
  // The score report says what there is instead.
  if (result === null || result === "waiting")
    return <Navigate to={report} replace />;
  return (
    <SectionBackground section="testme">
      <ScreenHeader
        backLabel="Back to the score report"
        onBack={leave}
        label={found ? byId(found.level).label : "HSK mock"}
        labelLang="en"
        title="Missed items"
      />
      {found ? (
        <WhenRead value={paper} failure="The questions could not be loaded.">
          {(paper) => <Items result={found} paper={paper} />}
        </WhenRead>
      ) : (
        <Loading />
      )}
      <Dock>
        <Button
          onClick={(clicks) => {
            if (clicks < 2) leave();
          }}
        >
          Done
        </Button>
      </Dock>
    </SectionBackground>
  );
}

export function Review() {
  const { id = "" } = useParams();
  return <Found key={id} id={id} />;
}
