// A recording as the exam plays it (docs/listening.md §2, §8): a set number of
// times with a quiet between, and nothing to pause or go back to. A spoken
// question, where there is one, follows the clip each time.

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { audioUrl, useAudio } from "../lib/audio";
import { remainingSeconds } from "../lib/countdown";

// Between two plays of the clip (docs/listening.md §9).
export const EXAM_GAP_SEC = 6;
// Between the clip and its spoken question (docs/listening.md §7).
export const EXAM_QUESTION_LEAD_SEC = 1;

// "interrupted": something paused it, such as a phone call or the app going to
// the background.
type ExamPhase =
  "ready" | "playing" | "quiet" | "interrupted" | "failed" | "done";

// What was last started, and how far it got. It outlives the sound, which
// another clip may take over.
interface Step {
  // The clip and question this is about.
  key: string;
  // Which play this is, from 1.
  play: number;
  question: boolean;
  started: boolean;
  // Heard to its end: the quiet follows, or nothing.
  over: boolean;
  // The quiet is held until the learner goes on.
  held: boolean;
  // Held in mid-sound, maybe before anything was heard.
  cut: boolean;
  // Seconds of the quiet still to go, as last told, and those it counts from.
  // Null is all of it.
  left: number | null;
  count: number | null;
  // Seconds into the sound.
  at: number;
  // The file could not be played.
  broken: boolean;
}
const first = (key: string): Step => ({
  key,
  play: 1,
  question: false,
  started: false,
  over: false,
  held: false,
  cut: false,
  left: null,
  count: null,
  at: 0,
  broken: false,
});

// `clip` and `question` are paths of the content files.
// The plays already heard before this screen opened are not given again.
const from = (
  key: string,
  heard: number,
  plays: number,
  asked: boolean,
): Step =>
  heard < plays
    ? { ...first(key), play: heard + 1 }
    : {
        ...first(key),
        play: plays,
        question: asked,
        started: true,
        over: true,
      };

export function useExamPlayback({
  clip,
  question,
  plays,
  gapSec = EXAM_GAP_SEC,
  heard = 0,
}: {
  clip: string;
  question?: string | undefined;
  plays: number;
  // Between two plays.
  gapSec?: number | undefined;
  // Read when the clip or question changes, and on the first render.
  heard?: number | undefined;
}) {
  const { play: start, stop, resume, state, waiting, position } = useAudio();
  const key = `${clip}|${question ?? ""}`;
  const asks = question !== undefined;
  const [step, setStep] = useState(() => from(key, heard, plays, asks));
  if (step.key !== key) setStep(from(key, heard, plays, asks));
  else if (step.started && !step.over) {
    if (state === "ended") setStep({ ...step, over: true });
    else if (state !== "idle" && position !== step.at)
      setStep({ ...step, at: position });
  }

  const questionNext = question !== undefined && !step.question;
  const more = questionNext || step.play < plays;
  const playAfter = questionNext ? step.play : step.play + 1;
  const phase: ExamPhase = !step.started
    ? "ready"
    : step.over && !more
      ? "done"
      : step.held
        ? "interrupted"
        : step.over
          ? "quiet"
          : step.broken
            ? "failed"
            : state === "paused"
              ? "interrupted"
              : state !== "idle"
                ? "playing"
                : // Another clip took its place, or it never played.
                  step.at > 0 || step.cut
                  ? "interrupted"
                  : "failed";

  const gap = questionNext ? EXAM_QUESTION_LEAD_SEC : gapSec;

  // Whether the sound that plays was asked for here: a headset or lock-screen
  // key can start it too.
  const asked = useRef(false);
  useEffect(() => {
    if (state === "ended") asked.current = false;
    else if (state === "playing" && !asked.current) stop();
  }, [state, stop]);

  const sound = useCallback(
    (
      play: number,
      spoken: boolean,
      // What the step goes back to if the browser refuses to start.
      back: (refused: Step) => Partial<Step>,
      from = 0,
    ) => {
      setStep({
        ...first(key),
        play,
        question: spoken,
        started: true,
        at: from,
      });
      asked.current = true;
      const path = spoken && question ? question : clip;
      void start(audioUrl(path), { from }).then((result) => {
        if (result === "blocked") {
          asked.current = false;
          setStep((s) => ({ ...s, ...back(s) }));
        }
        if (result === "failed") setStep((s) => ({ ...s, broken: true }));
      });
    },
    [start, key, clip, question],
  );

  useEffect(() => {
    if (phase !== "quiet") return;
    const until = Date.now() + (step.count ?? gap) * 1000;
    const timer = setInterval(() => {
      const seconds = remainingSeconds(until, Date.now());
      if (seconds > 0) setStep((s) => ({ ...s, left: seconds }));
      else
        sound(playAfter, questionNext, () => ({
          play: step.play,
          question: step.question,
          over: true,
          held: true,
          left: 0,
        }));
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [
    phase,
    gap,
    step.count,
    step.play,
    step.question,
    playAfter,
    questionNext,
    sound,
  ]);

  // Stops the sound and the quiet, which wait for the learner to go on.
  const hold = useCallback(() => {
    asked.current = false;
    stop();
    setStep((s) => (s.over ? { ...s, held: true } : { ...s, cut: s.started }));
  }, [stop]);

  // In the background they wait too (docs/listening.md §8).
  useEffect(() => {
    const hidden = () => {
      if (document.visibilityState === "hidden") hold();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [hold]);

  // Another clip or question: the old one stops, and stays stopped.
  useEffect(
    () => () => {
      asked.current = false;
      stop();
    },
    [key, stop],
  );

  const go = () => {
    // In the background nothing starts: it would play unheard.
    if (document.visibilityState === "hidden") return;
    if (phase === "ready")
      sound(step.play, step.question, () => ({ started: false }));
    else if (phase === "failed")
      sound(step.play, step.question, () => ({ broken: true }), step.at);
    else if (phase !== "interrupted") return;
    else if (step.held) {
      // Refused at the end of the quiet: the tap starts what was due.
      if (step.left === 0)
        sound(playAfter, questionNext, () => ({
          play: step.play,
          question: step.question,
          over: true,
          held: true,
          left: 0,
        }));
      else setStep({ ...step, held: false, count: step.left });
    } else if (state === "paused") {
      asked.current = true;
      void resume().then((result) => {
        if (result === "blocked") asked.current = false;
      });
    } else sound(step.play, step.question, () => ({}), step.at);
  };
  const latest = useRef(go);
  useLayoutEffect(() => {
    latest.current = go;
  });

  // A play counts once it was heard, not when its file failed or it was held
  // before it sounded (docs/contracts/app.md).
  const unheard =
    !step.over &&
    !step.question &&
    (phase === "failed" || (phase === "interrupted" && step.at === 0));

  return {
    phase,
    // Plays not yet heard.
    left: step.started ? plays - step.play + (unheard ? 1 : 0) : plays,
    hold,
    // In a quiet, the play that comes next.
    play: step.over && more ? playAfter : step.play,
    plays,
    // Plays heard to their end, the spoken question included.
    done: step.over && !questionNext ? step.play : step.play - 1,
    // The sound is held until more of the file arrives.
    waiting,
    // Whether what sounds, or comes after the quiet, is the question.
    spoken: phase === "quiet" ? questionNext : step.question,
    // Seconds left of the quiet.
    quiet: phase === "quiet" ? (step.left ?? gap) : 0,
    // Seconds into the clip, or null once it has been heard through.
    heard: !step.started ? 0 : step.over || step.question ? null : step.at,
    // Starts the plays, or goes on with one that was cut off. The same function
    // on every render.
    start: useCallback(() => {
      latest.current();
    }, []),
    reset: useCallback(() => {
      asked.current = false;
      stop();
      setStep(first(key));
    }, [stop, key]),
  };
}
