// Part 1 of HSK Speaking, listen and repeat (docs/test-me-speaking.md §3.1):
// each sentence is heard once, with no text, and said again within 10 seconds.

import { useEffect, useRef, useState } from "react";
import { sectionVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/focus";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionTimer } from "../../ui/SectionTimer";
import { useExamPlayback } from "../../ui/useExamPlayback";
import styles from "./speaking.module.css";
import { useRecording, type Send, type Trouble } from "./useRecording";

export const REPEAT_SECONDS = 10;
// Orange, then red (docs/test-me-speaking.md §1).
const WARNINGS = [5, 3];

export interface Answer {
  itemId: string;
  text: string;
  uncertain: string[];
}

export interface RepeatItem {
  id: string;
  // The recording's path in the content files.
  audio: string;
}

const TROUBLE: Record<Trouble, string> = {
  empty: "We heard nothing.",
  quiet: "That was very quiet.",
  unsent: "Your answer was not sent.",
  cap: "Today's limit for recordings is used up.",
};

const NO_MICROPHONE = {
  denied:
    "Microphone access is off. Allow it for this site in your browser, then try again.",
  none: "No microphone was found. Connect one, then try again.",
};

export function Part1({
  items,
  send,
  onDone,
  onBack,
}: {
  items: readonly RepeatItem[];
  send: Send;
  // The answers given, one for each sentence that was not skipped.
  onDone: (answers: Answer[]) => void;
  onBack: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [microphone, setMicrophone] = useState<"denied" | "none" | null>(null);
  const item = items[index] as RepeatItem;
  const playback = useExamPlayback({ clip: item.audio, plays: 1 });
  const { state, level, open, record, stop, resend, reset } = useRecording({
    seconds: REPEAT_SECONDS,
    send,
  });

  // The sentence has ended: the answer begins.
  const heard = playback.phase === "done";
  useEffect(() => {
    if (heard && state.phase === "idle") record();
  }, [heard, state.phase, record]);

  // The button that goes on takes the focus of the one that was there.
  const onward = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (state.phase === "done") onward.current?.focus();
  }, [state.phase]);

  // Asks for the microphone first, then does what needs it.
  const withMicrophone = async (then: () => void) => {
    const opened = await open();
    if (opened === "open") then();
    if (opened !== "gone") setMicrophone(opened === "open" ? null : opened);
  };

  const play = () => void withMicrophone(playback.start);
  // The sentence is not heard again.
  const recordAgain = () => {
    reset();
    void withMicrophone(record);
  };

  const next = (answer?: Answer) => {
    const all = answer ? [...answers, answer] : answers;
    setAnswers(all);
    reset();
    if (index + 1 < items.length) setIndex(index + 1);
    else onDone(all);
  };

  const status =
    state.phase === "recording"
      ? "Recording"
      : state.phase === "sending"
        ? "Saving your answer…"
        : state.phase === "done"
          ? "Saved"
          : playback.phase === "playing"
            ? "Listen"
            : "";

  return (
    <main className={styles.page} style={sectionVariables("writing")}>
      <ScreenHeader
        label="第一部分 · 听后重复"
        title="Listen and repeat"
        documentTitle="HSK Speaking 3 · Part 1"
        backLabel="Back to Test Me"
        onBack={onBack}
        trailing={
          <span className={styles.position}>
            {index + 1} of {items.length}
          </span>
        }
      />
      <section className={styles.card}>
        <p
          role="status"
          className={styles.status}
          data-recording={state.phase === "recording" || undefined}
        >
          {status}
        </p>
        {state.phase === "recording" && (
          <>
            <SectionTimer deadline={state.deadline} warnings={WARNINGS} />
            <meter
              className={styles.level}
              aria-label="Microphone level"
              value={level}
            />
            <Button onClick={stop}>Done</Button>
          </>
        )}
        {state.phase === "idle" && !heard && playback.phase !== "playing" && (
          <>
            <p className={styles.quiet}>
              {playback.phase === "failed"
                ? "The sentence could not be played."
                : "You hear the sentence once. Then say it."}
            </p>
            <Button onClick={play}>Play sentence</Button>
          </>
        )}
        {state.phase === "idle" && heard && microphone && (
          <Button onClick={recordAgain}>Try again</Button>
        )}
        {state.phase === "done" && (
          <Button
            ref={onward}
            onClick={(clicks) => {
              // The second tap of a double tap does nothing.
              if (clicks > 1) return;
              next({ itemId: item.id, ...state.heard });
            }}
          >
            {index + 1 < items.length ? "Next sentence" : "Finish part 1"}
          </Button>
        )}
        {state.phase === "trouble" && (
          <>
            <Notice className={styles.notice}>{TROUBLE[state.trouble]}</Notice>
            {state.trouble === "unsent" && (
              <Button onClick={resend}>Send again</Button>
            )}
            {state.trouble === "quiet" && (
              <Button onClick={resend}>Send it anyway</Button>
            )}
            {state.trouble !== "cap" && (
              <Button
                variant={state.trouble === "empty" ? "primary" : "tinted"}
                onClick={recordAgain}
              >
                Record again
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={(clicks) => {
                if (clicks <= 1) next();
              }}
            >
              Skip this sentence
            </Button>
          </>
        )}
        {microphone && (
          <Notice className={styles.notice}>{NO_MICROPHONE[microphone]}</Notice>
        )}
      </section>
    </main>
  );
}
