// Part 1 of HSK Speaking, listen and repeat (docs/test-me-speaking.md §3.1):
// each sentence is heard once, with no text, and said again within 10 seconds.

import { useEffect, useRef, useState } from "react";
import { byId } from "../../lib/levels";
import { sectionVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/focus";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionTimer } from "../../ui/SectionTimer";
import { useExamPlayback } from "../../ui/useExamPlayback";
import styles from "./speaking.module.css";
import { once, TroublePanel } from "./Trouble";
import { useRecording, type Send } from "./useRecording";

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

export function Part1({
  level,
  items,
  send,
  onDone,
  onBack,
}: {
  level: number;
  items: readonly RepeatItem[];
  send: Send;
  // The answers given, one for each sentence that was not skipped.
  onDone: (answers: Answer[]) => void;
  onBack: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  // The sentence was asked to play; and was cut off before its end.
  const [asked, setAsked] = useState(false);
  const [cut, setCut] = useState(false);
  const item = items[index] as RepeatItem;
  const playback = useExamPlayback({ clip: item.audio, plays: 1 });
  const recording = useRecording({ seconds: REPEAT_SECONDS, send });
  const { state, prepare, record, release, reset } = recording;
  const { label, exam } = byId(level);

  const heard = playback.phase === "done";
  const failed = playback.phase === "failed";
  const interrupted = playback.phase === "interrupted";
  // The browser refused to start the sound.
  const blocked = asked && playback.phase === "ready";

  // The sentence has ended: the answer begins.
  useEffect(() => {
    if (heard && state.phase === "ready") record();
  }, [heard, state.phase, record]);

  // No sentence is coming: the microphone is let go.
  useEffect(() => {
    if (failed || blocked) release();
  }, [failed, blocked, release, state.phase]);

  // A sentence not heard whole, or one during which the microphone was lost,
  // is heard again from its start.
  const spoilt = state.phase === "trouble" && playback.phase === "playing";
  if (interrupted && !cut) setCut(true);
  if ((interrupted || spoilt) && asked) setAsked(false);
  const restart = playback.reset;
  useEffect(() => {
    if (!interrupted && !spoilt) return;
    release();
    restart();
  }, [interrupted, spoilt, release, restart]);

  // The focus follows what is on screen (docs/contracts/app.md, Screens): the
  // button that goes on, or the status when the pressed button has gone. A
  // message takes it itself.
  const stopping = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.phase === "recording" || state.phase === "done")
      stopping.current?.querySelector("button")?.focus();
    else if (document.activeElement === document.body) status.current?.focus();
  }, [state.phase, playback.phase, index]);

  const play = () => {
    setCut(false);
    void prepare().then((open) => {
      if (!open) return;
      setAsked(true);
      playback.start();
    });
  };

  const next = (answer?: Answer) => {
    const all = answer ? [...answers, answer] : answers;
    reset();
    setAsked(false);
    setCut(false);
    if (index + 1 < items.length) {
      setAnswers(all);
      setIndex(index + 1);
    } else onDone(all);
  };
  const skip = (
    <Button
      variant="ghost"
      onClick={once(() => {
        next();
      })}
    >
      Skip this sentence
    </Button>
  );

  // What is said, and whether the sentence still has to be heard.
  const playing = playback.phase === "playing";
  const said = {
    idle: playing ? "Listen" : "",
    asking: "Waiting for the microphone",
    ready: playing ? "Listen" : "",
    recording: "Recording",
    sending: "Sending your answer",
    done: "Answer sent",
    trouble: "",
  }[state.phase];
  const waiting =
    (state.phase === "idle" || state.phase === "ready") && !playing;
  const capped = state.phase === "trouble" && state.trouble === "cap";

  return (
    <main className={styles.page} style={sectionVariables("writing")}>
      <ScreenHeader
        label="第一部分 · 听后重复"
        title={exam.speaking?.parts[0]?.name ?? ""}
        documentTitle={`${label} Speaking · Part 1`}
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
          ref={status}
          role="status"
          tabIndex={-1}
          className={said ? styles.status : styles.unseen}
          data-recording={state.phase === "recording" || undefined}
        >
          {said || `Sentence ${String(index + 1)} of ${String(items.length)}`}
        </p>
        {state.phase === "recording" && (
          <>
            <SectionTimer deadline={state.deadline} warnings={WARNINGS} />
            <meter
              className={styles.level}
              aria-label="Microphone level"
              value={recording.level}
            />
          </>
        )}
        <div ref={stopping} className={styles.actions}>
          {state.phase === "recording" && (
            <Button onClick={once(recording.stop)}>Done</Button>
          )}
          {state.phase === "done" && (
            <Button
              onClick={once(() => {
                next({ itemId: item.id, ...state.heard });
              })}
            >
              {index + 1 < items.length ? "Next sentence" : "Finish part 1"}
            </Button>
          )}
        </div>
        {waiting && failed && (
          <Notice className={styles.notice}>
            The sentence could not be played.
          </Notice>
        )}
        {waiting && cut && (
          <Notice className={styles.notice}>
            You left while the sentence was playing.
          </Notice>
        )}
        {waiting && !heard && (
          <>
            {!failed && !cut && (
              <p className={styles.quiet}>
                You hear the sentence once. Then say it.
              </p>
            )}
            <Button onClick={once(play)}>Play sentence</Button>
          </>
        )}
        {state.phase === "trouble" && (
          <TroublePanel
            state={state}
            retry={
              heard
                ? { label: "Record again", act: record }
                : { label: "Try again", act: play }
            }
            onSend={recording.resend}
          />
        )}
        {capped ? (
          // The part ends here; what was answered is kept for the feedback.
          <Button
            onClick={once(() => {
              reset();
              onDone(answers);
            })}
          >
            Finish part 1
          </Button>
        ) : (
          (state.phase === "trouble" ||
            state.phase === "asking" ||
            (waiting && (failed || cut))) &&
          skip
        )}
      </section>
    </main>
  );
}
