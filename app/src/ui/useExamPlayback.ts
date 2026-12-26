// A recording as the exam plays it (docs/listening.md §2, §8): a set number of
// times with a quiet between, and nothing to pause or go back to. A spoken
// question, where there is one, follows the clip each time.

import { useCallback, useEffect, useState } from "react";
import { audioUrl, useAudio } from "../lib/audio";
import { remainingSeconds } from "../lib/countdown";

// Between two plays of the clip (docs/listening.md §9).
export const EXAM_GAP_SEC = 6;
// Between the clip and its spoken question (docs/listening.md §7).
export const EXAM_QUESTION_LEAD_SEC = 1;

// "interrupted": something paused it, such as a phone call.
type ExamPhase =
  "ready" | "playing" | "quiet" | "interrupted" | "failed" | "done";

// What was last started. The rest follows from where its sound is.
interface Step {
  // Which play this is, from 1.
  play: number;
  question: boolean;
  started: boolean;
  // Every play has been heard, whatever the sound does from then on.
  done: boolean;
}
const FIRST: Step = { play: 1, question: false, started: false, done: false };

// `clip` and `question` are paths of the content files.
export function useExamPlayback({
  clip,
  question,
  plays,
}: {
  clip: string;
  question?: string | undefined;
  plays: number;
}) {
  const { play: start, stop, resume, state, position } = useAudio();
  const [step, setStep] = useState(FIRST);
  const questionNext = question !== undefined && !step.question;
  const more = questionNext || step.play < plays;
  const over = step.started && state === "ended" && !more;
  if (over && !step.done) setStep({ ...step, done: true });
  const phase: ExamPhase = step.done
    ? "done"
    : !step.started
      ? "ready"
      : state === "playing"
        ? "playing"
        : state === "paused"
          ? "interrupted"
          : state === "idle"
            ? "failed"
            : more
              ? "quiet"
              : "done";

  const gap = questionNext ? EXAM_QUESTION_LEAD_SEC : EXAM_GAP_SEC;
  // Seconds of the quiet still to go, as last told.
  const [left, setLeft] = useState<number | null>(null);

  const sound = useCallback(
    (play: number, spoken: boolean) => {
      setStep({ play, question: spoken, started: true, done: false });
      setLeft(null);
      void start(audioUrl(spoken && question ? question : clip));
    },
    [start, clip, question],
  );

  const playAfter = questionNext ? step.play : step.play + 1;
  useEffect(() => {
    if (phase !== "quiet") return;
    const until = Date.now() + gap * 1000;
    const timer = setInterval(() => {
      const seconds = remainingSeconds(until, Date.now());
      if (seconds > 0) setLeft(seconds);
      else sound(playAfter, questionNext);
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [phase, gap, playAfter, questionNext, sound]);

  return {
    phase,
    // In a quiet, the play that comes next.
    play: phase === "quiet" ? playAfter : step.play,
    plays,
    // Seconds left of the quiet.
    quiet: phase === "quiet" ? (left ?? gap) : 0,
    // Seconds into the clip, or null once it has been heard through.
    heard: !step.started
      ? 0
      : step.done || step.question || state === "ended"
        ? null
        : position,
    // Starts the plays, or goes on with one that was cut off.
    start: () => {
      if (phase === "ready" || phase === "failed")
        sound(step.play, step.question);
      else if (phase === "interrupted") void resume();
    },
    reset: useCallback(() => {
      stop();
      setStep(FIRST);
      setLeft(null);
    }, [stop]),
  };
}
