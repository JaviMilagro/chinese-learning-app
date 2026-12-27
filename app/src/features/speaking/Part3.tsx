// Part 3 of HSK Speaking, answer the questions (docs/test-me-speaking.md §3.1):
// 3 minutes to prepare each, with notes if wanted, then 1.5 minutes to answer.
// The answer may start early; there is no way back to preparing.

import { useContext, useEffect, useRef, useState } from "react";
import type { SpeakingSet } from "../../lib/content-types";
import { useCountdown } from "../../lib/countdown";
import { Button } from "../../ui/Button";
import { SectionTimer } from "../../ui/SectionTimer";
import { SpeakingCard } from "./SpeakingCard";
import styles from "./speaking.module.css";
import { HeldContext } from "./steps";
import { once } from "../../lib/once";
import { useAnswers, type Answer } from "./useAnswers";
import { useRecording, type Send } from "./useRecording";

export const PREPARE_SECONDS = 180;
export const ANSWER_SECONDS = 90;
const WARNINGS = [30, 10];
// The end of the preparing comes on time if it is noticed this soon.
const LATE_MS = 2000;

const prepareUntil = () => Date.now() + PREPARE_SECONDS * 1000;

export function Part3({
  level,
  items,
  send,
  onDone,
  onBack,
}: {
  level: number;
  items: SpeakingSet["questions"];
  send: Send;
  // The answers given, one for each question that was not skipped.
  onDone: (answers: Answer[], capped?: boolean) => void;
  onBack: () => void;
}) {
  const recording = useRecording({ seconds: ANSWER_SECONDS, send });
  const { state, record, reset } = recording;
  const answered = useAnswers(items, reset, onDone);
  const [deadline, setDeadline] = useState(prepareUntil);
  // The learner's own, never sent or kept.
  const [notes, setNotes] = useState("");

  const preparing = state.phase === "idle";
  const held = useContext(HeldContext);

  // The page was out of view while this question was being prepared.
  const away = useRef(false);
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === "hidden") away.current = true;
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
    };
  }, []);
  // The answer begins by itself only for a learner who saw the time run out:
  // in view all along, and on time, which a device that slept is not. Anyone
  // else gets the button, as does one who is being asked whether to leave.
  const left = useCountdown(deadline, () => {
    const seen = !away.current && !held;
    if (preparing && seen && Date.now() - deadline <= LATE_MS) record();
  });

  const next = (answer?: Parameters<typeof answered.next>[0]) => {
    if (!answered.next(answer)) return;
    setDeadline(prepareUntil());
    away.current = false;
    setNotes("");
  };

  return (
    <SpeakingCard
      level={level}
      part={3}
      noun="question"
      index={answered.index}
      count={answered.count}
      recording={recording}
      warnings={WARNINGS}
      shown={
        <p lang="zh-CN" className={styles.asked}>
          {answered.item.hanzi}
        </p>
      }
      retry={{ label: "Record again", act: record }}
      onNext={next}
      onSkip={() => {
        next();
      }}
      onFinish={answered.finish}
      onBack={onBack}
    >
      {preparing && (
        <p role="status" className={styles.quiet}>
          {left > 0 ? "Prepare your answer." : "Time to answer."}
        </p>
      )}
      {preparing && left > 0 && (
        <SectionTimer deadline={deadline} warnings={WARNINGS} />
      )}
      {/* One box until the answer is sent: what is being typed stays. */}
      {state.phase !== "done" && (
        <label className={styles.notes}>
          Your notes (optional)
          <textarea
            rows={3}
            value={notes}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => {
              setNotes(event.target.value);
            }}
          />
        </label>
      )}
      {preparing && <Button onClick={once(record)}>Start answer</Button>}
    </SpeakingCard>
  );
}
