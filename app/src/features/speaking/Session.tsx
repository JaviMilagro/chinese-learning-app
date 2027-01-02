// One practice of HSK Speaking: the three parts in the exam's order, then the
// whole attempt to the feedback (docs/test-me-speaking.md §1, §2). The answers'
// text is kept here, in memory only.

import { useState, type ReactNode } from "react";
import { useWaking, WAKING } from "../../data/open";
import type { SpeakingSet } from "../../lib/content-types";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { Loading } from "../../ui/Loading";
import { Notice } from "../../ui/focus";
import { useLeave } from "../../ui/useLeave";
import { Frame } from "./Frame";
import { Part1 } from "./Part1";
import { Part2 } from "./Part2";
import { Part3 } from "./Part3";
import styles from "./speaking.module.css";
import { HeldContext, StepsContext } from "./steps";
import { once } from "../../lib/once";
import { useAskBeforeLeaving } from "./useAskBeforeLeaving";
import type { Answer, Early } from "./useAnswers";
import { canRecord, type Send } from "./useRecording";

const HUB = "/test?tab=speaking";

// What the feedback is asked about.
export interface Attempt {
  level: number;
  setId: string;
  answers: Answer[];
  // The practice ended early, and why.
  capped: Early;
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
  const [ended, setEnded] = useState<{ capped: Early }>();
  // Said before the learner begins, not after the first answer.
  const [able] = useState(canRecord);
  // Before the learner begins, a server that sleeps is waited for.
  const waking = useWaking(part === 0);
  const leave = useLeave(HUB);
  const leaving = useAskBeforeLeaving(part > 0 && !ended, HUB);
  const { label, exam } = byId(set.level);
  const names = exam.speaking?.parts.map((one) => one.name) ?? [];
  const title = `${label} Speaking`;

  const done = (given: Answer[], capped: Early = false) => {
    const all = [...answers, ...given];
    setAnswers(all);
    if (!capped && part < 3) {
      setPart(part + 1);
      return;
    }
    setEnded({ capped });
  };

  if (ended && answers.length)
    return feedback({
      level: set.level,
      setId: set.setId,
      answers,
      capped: ended.capped,
    });
  if (!part || ended)
    return (
      <Frame title={title} onBack={leave}>
        {!able ? (
          <>
            <Notice className={styles.notice}>
              This browser cannot record for HSK Speaking. On an iPhone or iPad,
              update to iOS 18.4 or later. Elsewhere, try another browser.
            </Notice>
            <Button onClick={once(leave)}>Back to Test Me</Button>
          </>
        ) : ended ? (
          <Notice className={styles.notice}>
            {ended.capped === "closed"
              ? "HSK Speaking is not available now, and no answer was recorded."
              : ended.capped
                ? "Today's limit for HSK Speaking is used up, and no answer was recorded."
                : "No answer was recorded, so there is nothing to give feedback on."}
          </Notice>
        ) : (
          <>
            <p className={styles.quiet}>
              Three parts: {names.join(", ").toLowerCase().replace("&", "and")}.
            </p>
            <p className={styles.quiet}>You speak into the microphone.</p>
            <p className={styles.quiet}>
              About {exam.speaking?.minutes} minutes.
            </p>
            <p className={styles.quiet}>
              Reloading the page loses this practice.
            </p>
            {waking ? (
              <>
                <p role="status" className={styles.notice}>
                  {WAKING}
                </p>
                <Loading />
              </>
            ) : (
              <Button
                onClick={once(() => {
                  leaving.enter();
                  setPart(1);
                })}
              >
                Start
              </Button>
            )}
          </>
        )}
      </Frame>
    );

  const rest = { level: set.level, send, onDone: done, onBack: leaving.ask };
  return (
    <StepsContext
      value={
        // The header names the part: the bar only counts.
        <div className={styles.steps}>
          <span className={styles.unseen}>
            Part {part} of {names.length}
          </span>
          {names.map((name, index) => (
            <span
              key={name}
              aria-hidden="true"
              data-reached={index < part || undefined}
            />
          ))}
        </div>
      }
    >
      {/* Behind the question nothing starts by itself or is sent. */}
      <HeldContext value={leaving.asking}>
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
      </HeldContext>
      {leaving.asking && (
        <ConfirmDialog
          title="Leave this practice?"
          confirmLabel="Leave"
          danger
          // The button hands over its click count; Escape hands over nothing.
          onCancel={(clicks?: number) => {
            leaving.stay(clicks !== undefined);
          }}
          onConfirm={leaving.leave}
        >
          <p>Your answers will be lost.</p>
        </ConfirmDialog>
      )}
    </StepsContext>
  );
}
