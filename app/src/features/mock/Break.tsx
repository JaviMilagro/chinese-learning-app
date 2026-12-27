// Between two sections (docs/test-me.md §6): the pause in which a full mock on
// paper copies its answers, or else a wait for the learner.

import { useEffect } from "react";
import { useCountdown } from "../../lib/countdown";
import { Button } from "../../ui/Button";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionTimer } from "../../ui/SectionTimer";
import styles from "./mock.module.css";
import type { Paper } from "./paper";
import { catchUp, type Session, startSection, type Stage } from "./session";

const NAMES = { reading: "Reading", writing: "Writing" };

export function Break({
  paper,
  stage,
  change,
  onExit,
}: {
  paper: Paper;
  stage: Extract<Stage, { at: "break" }>;
  change: (to: (session: Session) => Session) => void;
  onExit: () => void;
}) {
  const { until, next } = stage;
  const left = useCountdown(until ?? Number.MAX_SAFE_INTEGER);
  // Also with more left than the pause has: the clock was set back.
  const due = until !== null && (left === 0 || left > paper.transferMin * 60);
  useEffect(() => {
    if (due) change((now) => catchUp(paper, now, Date.now()));
  }, [due, paper, change]);
  return (
    <>
      <ScreenHeader
        backLabel="Leave the mock"
        onBack={onExit}
        title={`${NAMES[next]} is next`}
      />
      <div className={styles.note}>
        {until !== null && (
          <p>
            Copy your answers to the answer sheet.{" "}
            <SectionTimer deadline={until} />
          </p>
        )}
        <Button
          onClick={(clicks) => {
            // Not the second tap of what ended the section before.
            if (clicks < 2)
              change((now) => startSection(paper, now, Date.now()));
          }}
        >
          {until === null ? `Start ${NAMES[next]}` : "Skip wait"}
        </Button>
      </div>
    </>
  );
}
