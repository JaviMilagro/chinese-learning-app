// One practice of HSK Speaking: the three parts in the exam's order, then the
// whole attempt to the feedback (docs/test-me-speaking.md §1, §2). The answers'
// text is kept here, in memory only.

import { useState, type ReactNode } from "react";
import type { SpeakingSet } from "../../lib/content-types";
import { byId } from "../../lib/levels";
import { sectionVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { useLeave } from "../../ui/useLeave";
import { Part1 } from "./Part1";
import { Part2 } from "./Part2";
import { Part3 } from "./Part3";
import styles from "./speaking.module.css";
import { StepsContext } from "./steps";
import { once } from "./Trouble";
import { useAskBeforeLeaving } from "./useAskBeforeLeaving";
import type { Answer } from "./useAnswers";
import type { Send } from "./useRecording";

const HUB = "/test?tab=speaking";

// What the feedback is asked about.
export interface Attempt {
  level: number;
  setId: string;
  answers: Answer[];
}

export function Session({
  set,
  send,
  feedback,
}: {
  set: SpeakingSet;
  send: Send;
  // The screen for an attempt with answers in it.
  feedback: (attempt: Attempt) => ReactNode;
}) {
  // 0 before the learner begins.
  const [part, setPart] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [ended, setEnded] = useState<{ attempt: Attempt; capped: boolean }>();
  const leave = useLeave(HUB);
  const leaving = useAskBeforeLeaving(part > 0 && !ended);
  const { label, exam } = byId(set.level);
  const names = exam.speaking?.parts.map((one) => one.name) ?? [];
  const title = `${label} Speaking`;

  const done = (given: Answer[], capped = false) => {
    const all = [...answers, ...given];
    setAnswers(all);
    if (!capped && part < 3) {
      setPart(part + 1);
      return;
    }
    const attempt = { level: set.level, setId: set.setId, answers: all };
    setEnded({ attempt, capped });
    leaving.drop();
  };

  if (ended?.attempt.answers.length) return feedback(ended.attempt);
  if (!part || ended)
    return (
      <main className={styles.page} style={sectionVariables("writing")}>
        <ScreenHeader
          title={title}
          backLabel="Back to Test Me"
          onBack={leave}
        />
        <section className={styles.card}>
          {ended ? (
            <p className={styles.quiet}>
              {ended.capped
                ? "Today's limit for recordings is used up, and no answer was recorded."
                : "No answer was recorded, so there is nothing to give feedback on."}
            </p>
          ) : (
            <>
              <p className={styles.quiet}>
                Three parts, about {exam.speaking?.minutes} minutes.
              </p>
              <p className={styles.quiet}>
                Reloading the page loses this practice.
              </p>
              <Button
                onClick={once(() => {
                  setPart(1);
                })}
              >
                Start
              </Button>
            </>
          )}
        </section>
      </main>
    );

  const rest = { level: set.level, send, onDone: done, onBack: leaving.ask };
  return (
    <StepsContext
      value={
        <ol className={styles.steps} aria-label={`Parts of ${title}`}>
          {names.map((name, index) => (
            <li
              key={name}
              aria-current={index + 1 === part ? "step" : undefined}
            >
              <span className={styles.unseen}>Part {index + 1}: </span>
              {name}
            </li>
          ))}
        </ol>
      }
    >
      {part === 1 ? (
        <Part1
          items={set.repeat.map(({ id, audio }) => ({
            id,
            audio: audio ?? "",
          }))}
          {...rest}
        />
      ) : part === 2 ? (
        <Part2 items={set.pictures} {...rest} />
      ) : (
        <Part3 items={set.questions} {...rest} />
      )}
      {leaving.asking && (
        <ConfirmDialog
          title="Leave this practice?"
          confirmLabel="Leave"
          danger
          onCancel={leaving.stay}
          onConfirm={() => {
            leaving.drop(leave);
          }}
        >
          <p>Your answers will be lost.</p>
        </ConfirmDialog>
      )}
    </StepsContext>
  );
}
