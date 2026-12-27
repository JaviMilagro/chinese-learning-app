// Between two sections (docs/test-me.md §6): the pause in which a full mock on
// paper copies its answers, or else a wait for the learner.

import { Button } from "../../ui/Button";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionTimer } from "../../ui/SectionTimer";
import styles from "./mock.module.css";
import type { Paper } from "./paper";
import { type Session, startSection, type Stage } from "./session";
import { TimeUp } from "./TimeUp";
import { useDue } from "./useDue";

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
  useDue(paper, change, until, paper.transferMin * 60);
  return (
    <>
      <ScreenHeader
        backLabel="Leave the mock"
        onBack={onExit}
        title={`${NAMES[next]} is next`}
      />
      {stage.timeUp && <TimeUp />}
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
