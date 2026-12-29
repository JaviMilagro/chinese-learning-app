// Between two sections (docs/test-me.md §6): the pause a full mock on paper has
// after Listening, or else a wait for the learner.

import { Button } from "../../ui/Button";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionTimer } from "../../ui/SectionTimer";
import { tapCounts } from "../../lib/once";
import styles from "./mock.module.css";
import { type Paper, SECTION_NAMES } from "./paper";
import { type Session, startSection, type Stage } from "./session";
import { TimeUp } from "./TimeUp";
import { useDue } from "./useDue";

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
  const minutes = paper.sections.find(({ id }) => id === next)?.minutes;
  useDue(paper, change, until, paper.transferMin * 60);
  return (
    <>
      <ScreenHeader
        backLabel="Leave the mock"
        onBack={onExit}
        title={`${SECTION_NAMES[next]} is next`}
      />
      {stage.timeUp && <TimeUp />}
      <div className={styles.note}>
        <p>
          {SECTION_NAMES[next]} has {minutes} minutes.{" "}
          {until === null
            ? "The clock starts when you tap."
            : "Its clock starts when the pause ends or you skip the wait."}
        </p>
        {/* A line of its own, so that it covers no word. */}
        {until !== null && (
          <div className={styles.pause}>
            <SectionTimer deadline={until} label="Pause" />
          </div>
        )}
        <Button
          onClick={(clicks) => {
            // Not the second tap of what ended the section before.
            if (tapCounts(clicks))
              change((now) => startSection(paper, now, Date.now()));
          }}
        >
          {until === null ? `Start ${SECTION_NAMES[next]}` : "Skip wait"}
        </Button>
      </div>
    </>
  );
}
