// The screen all three parts of HSK Speaking share: the header, and one card
// with what is asked, the recording, and what can be done next.

import { useContext, useEffect, useRef, type ReactNode } from "react";
import { capitalize } from "../../lib/format";
import { byId } from "../../lib/levels";
import { sectionVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { NeuralOrb } from "../../ui/NeuralOrb";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionTimer } from "../../ui/SectionTimer";
import type { Early } from "./useAnswers";
import styles from "./speaking.module.css";
import { StepsContext } from "./steps";
import { once } from "../../lib/once";
import { SlowSending, TroublePanel } from "./Trouble";
import type { Heard, useRecording } from "./useRecording";

const CHINESE = ["听后重复", "看图说话", "回答问题"];
const NUMBERS = ["第一部分", "第二部分", "第三部分"];

export function SpeakingCard({
  level,
  part,
  noun,
  index,
  count,
  recording,
  warnings,
  listening = false,
  changes,
  shown,
  children,
  retry,
  skippable = false,
  onNext,
  onSkip,
  onFinish,
  onBack,
}: {
  level: number;
  part: 1 | 2 | 3;
  // What one item of the part is called.
  noun: "sentence" | "picture" | "question";
  index: number;
  count: number;
  recording: ReturnType<typeof useRecording>;
  // Seconds left at which the clock turns orange, then red.
  warnings: readonly number[];
  // A sentence is being played.
  listening?: boolean;
  // What else in the part takes a button away when it changes.
  changes?: string;
  // What is asked about, which stays on screen.
  shown?: ReactNode;
  // What the part itself offers before the recording.
  children?: ReactNode;
  // The way to another try after trouble.
  retry: { label: string; act: () => void };
  // The item cannot be done, and no trouble with the recording says so.
  skippable?: boolean;
  onNext: (heard: Heard) => void;
  onSkip: () => void;
  // Ends the part here, at the day's limit.
  onFinish: (early: Early) => void;
  onBack: () => void;
}) {
  const { state } = recording;
  const { label, exam } = byId(level);
  // The line of a whole practice; nothing for a part by itself.
  const steps = useContext(StepsContext);
  const position = `${capitalize(noun)} ${String(index + 1)} of ${String(count)}`;

  // The focus follows what is on screen (docs/contracts/app.md, Screens): the
  // button that goes on, or the status when the pressed button has gone. A
  // message takes it itself.
  const actions = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    // Not from under the fingers of a learner typing notes: the next Space
    // would press the button.
    if (document.activeElement instanceof HTMLTextAreaElement) return;
    if (state.phase === "recording" || state.phase === "done")
      actions.current?.querySelector("button")?.focus();
  }, [state.phase]);
  // A new item, or a picture asked for again, takes a pressed button away
  // too. Only then, and without scrolling: the focus is also on nothing after a
  // tap on empty space, and the page must stay where it was.
  useEffect(() => {
    if (document.activeElement === document.body)
      status.current?.focus({ preventScroll: true });
  }, [index, state.phase, changes]);

  const listen = listening ? "Listen" : "";
  const said = {
    idle: listen,
    asking: "Waiting for the microphone",
    ready: listen,
    recording: "Recording",
    sending: "Sending your answer",
    done: "Answer sent",
    trouble: "",
  }[state.phase];

  return (
    <main className={styles.page} style={sectionVariables("writing")}>
      <ScreenHeader
        label={`${String(NUMBERS[part - 1])} · ${String(CHINESE[part - 1])}`}
        title={exam.speaking?.parts[part - 1]?.name ?? ""}
        documentTitle={`${label} Speaking · Part ${String(part)}`}
        backLabel="Back to Test Me"
        onBack={onBack}
        trailing={
          <span className={styles.position}>
            {index + 1} of {count}
          </span>
        }
      />
      {steps}
      <section className={styles.card}>
        {shown}
        {state.phase === "recording" && (
          <NeuralOrb size={88} mode="recording" />
        )}
        <p
          ref={status}
          role="status"
          tabIndex={-1}
          className={said ? styles.status : styles.unseen}
          data-recording={state.phase === "recording" || undefined}
        >
          {said || position}
        </p>
        {state.phase === "recording" && (
          <>
            <SectionTimer deadline={state.deadline} warnings={warnings} />
            <meter
              className={styles.level}
              aria-label="Microphone level"
              value={recording.level}
            />
          </>
        )}
        <div ref={actions} className={styles.actions}>
          {state.phase === "recording" && (
            <Button onClick={once(recording.stop)}>Done</Button>
          )}
          {state.phase === "done" && (
            <Button
              onClick={once(() => {
                onNext(state.heard);
              })}
            >
              {index + 1 < count
                ? `Next ${noun}`
                : `Finish part ${String(part)}`}
            </Button>
          )}
        </div>
        {state.phase === "sending" && (
          <SlowSending onCancel={recording.cancel} />
        )}
        {children}
        {state.phase === "trouble" && (
          <TroublePanel state={state} retry={retry} onSend={recording.resend} />
        )}
        {state.phase === "trouble" &&
        (state.trouble === "cap" || state.trouble === "closed") ? (
          // What was answered is kept for the feedback.
          <Button
            onClick={once(() => {
              onFinish(state.trouble === "closed" ? "closed" : true);
            })}
          >
            Finish practice
          </Button>
        ) : (
          (state.phase === "trouble" ||
            state.phase === "asking" ||
            skippable) && (
            <Button variant="ghost" onClick={once(onSkip)}>
              {`Skip this ${noun}`}
            </Button>
          )
        )}
      </section>
    </main>
  );
}
