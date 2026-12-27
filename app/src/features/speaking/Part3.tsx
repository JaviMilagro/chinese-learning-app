// Part 3 of HSK Speaking, answer the questions (docs/test-me-speaking.md §3.1):
// 3 minutes to prepare each, with notes if wanted, then 1.5 minutes to answer.
// The answer may start early; there is no way back to preparing.

import { useState } from "react";
import type { SpeakingSet } from "../../lib/content-types";
import { useCountdown } from "../../lib/countdown";
import { Button } from "../../ui/Button";
import { SectionTimer } from "../../ui/SectionTimer";
import { AnswerCard } from "./AnswerCard";
import styles from "./speaking.module.css";
import { once } from "./Trouble";
import { useAnswers, type Answer } from "./useAnswers";
import { useRecording, type Send } from "./useRecording";

export const PREPARE_SECONDS = 180;
export const ANSWER_SECONDS = 90;
const WARNINGS = [30, 10];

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
  onDone: (answers: Answer[]) => void;
  onBack: () => void;
}) {
  const recording = useRecording({ seconds: ANSWER_SECONDS, send });
  const { state, record, reset } = recording;
  const answered = useAnswers(items, reset, onDone);
  const [deadline, setDeadline] = useState(prepareUntil);
  // The answer has begun, and the preparing is over.
  const [begun, setBegun] = useState(false);
  // The learner's own, never sent or kept.
  const [notes, setNotes] = useState("");

  const begin = () => {
    setBegun(true);
    record();
  };
  // Out of time. In the background nothing starts: the button waits.
  useCountdown(deadline, () => {
    if (!begun && document.visibilityState === "visible") begin();
  });

  const next = (answer?: Parameters<typeof answered.next>[0]) => {
    if (!answered.next(answer)) return;
    setDeadline(prepareUntil());
    setBegun(false);
    setNotes("");
  };

  return (
    <AnswerCard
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
      {!begun && (
        <>
          <p className={styles.quiet}>Prepare your answer.</p>
          <SectionTimer deadline={deadline} warnings={WARNINGS} />
        </>
      )}
      {(!begun || state.phase === "recording") && (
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
      {!begun && <Button onClick={once(begin)}>Start answer</Button>}
    </AnswerCard>
  );
}
