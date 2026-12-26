// What a learner does with a recorded clip that has lines: the practice controls,
// and Exam conditions, which lock them until the plays finish
// (docs/listening.md §2, §7.5).

import { useEffect, useState } from "react";
import { audioUrl, SLOW_RATE, useAudio, type AudioState } from "../lib/audio";
import { useExamPlayback } from "./useExamPlayback";

export interface TrackLine {
  startSec: number;
  endSec: number;
  // Waveform heights.
  bars: readonly number[];
}

// A "Line" tap this soon into a line means the one before, in seconds.
const JUST_STARTED = 1;

// In the background practice pauses, and keeps its place (docs/listening.md §8).
export function usePauseWhenHidden(stop: () => void) {
  useEffect(() => {
    const pause = () => {
      if (document.visibilityState === "hidden") stop();
    };
    document.addEventListener("visibilitychange", pause);
    return () => {
      document.removeEventListener("visibilitychange", pause);
    };
  }, [stop]);
}

export function useClipPlayer({
  clip,
  lines,
  plays,
  question,
  examFirst = false,
}: {
  // The path of the full recording, as the content file holds it.
  clip: string;
  lines: readonly TrackLine[];
  // How often the exam plays it (levels.byId(level).exam.listenPlays).
  plays: number;
  // The path of the spoken question the exam adds to each play.
  question?: string | undefined;
  // Exam conditions from the start, as the Quiz of a clip inherits them.
  examFirst?: boolean;
}) {
  const audio = useAudio();
  const exam = useExamPlayback({ clip, question, plays });
  const [examOn, setExamOn] = useState(examFirst);
  const [slow, setSlow] = useState(false);
  // Where the next play starts, when a line was picked while nothing played.
  const [from, setFrom] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  // The second practice has reached, where it goes on from once the element no
  // longer says. Null until something is practised: the exam has not been left.
  const [kept, setKept] = useState<number | null>(null);
  // Whether the element started what was last asked of it: a file that cannot
  // be played reads as playing for a moment.
  const [sounded, setSounded] = useState(false);
  // The element's place no longer counts, after a new start. "playing": it was
  // still sounding then, and is yet to stop.
  const [forgot, setForgot] = useState<"playing" | "quiet" | null>(null);
  if (forgot === "playing" && audio.state !== "playing") setForgot("quiet");
  if (forgot === "quiet" && audio.state === "playing") setForgot(null);
  const element: AudioState = forgot ? "idle" : audio.state;

  const duration = lines.at(-1)?.endSec ?? 0;
  const locked = examOn && exam.phase !== "done";
  const rate = slow ? SLOW_RATE : 1;
  // The exam has played it, and nothing was done with it since.
  const untouched = examOn && !locked && from === null && kept === null;
  const reached =
    element === "ended" ? 0 : element === "idle" ? null : audio.position;
  if (!locked && reached !== null && reached !== kept) setKept(reached);
  // A picked line is done with once the element plays, whoever started it.
  if (from !== null && element === "playing") setFrom(null);
  const forget = () => {
    setFrom(null);
    setKept(null);
    setFailed(false);
    setForgot(audio.state === "playing" ? "playing" : "quiet");
  };
  // Another question starts over, as its exam does. Last, so that it wins.
  const [about, setAbout] = useState(question);
  if (about !== question) {
    setAbout(question);
    forget();
  }
  const state: AudioState = locked ? "idle" : element;
  const position = Math.min(
    duration,
    locked
      ? (exam.heard ?? duration)
      : untouched
        ? duration
        : (from ??
          (element === "ended"
            ? duration
            : element === "idle"
              ? (kept ?? 0)
              : audio.position)),
  );
  const line = Math.max(
    0,
    lines.findLastIndex(({ startSec }) => startSec <= position),
  );

  // While locked, the exam's own sound and no other: a headset or lock-screen
  // key can start the practice clip again.
  const { state: practice, stop } = audio;
  useEffect(() => {
    if (locked && practice === "playing") stop();
  }, [locked, practice, stop]);

  usePauseWhenHidden(stop);
  // Nor does a question's sound run on into the next.
  useEffect(() => stop, [question, stop]);

  const playFrom = async (second: number) => {
    setKept(second);
    setFailed(false);
    setForgot(null);
    setSounded(false);
    const result = await audio.play(audioUrl(clip), { rate, from: second });
    if (result === "played") setSounded(true);
    setFailed(result === "failed" || result === "blocked");
  };
  const startOf = (index: number) => lines[index]?.startSec ?? 0;

  return {
    lines,
    duration,
    position,
    line,
    slow,
    // True until the exam plays finish.
    locked,
    examOn,
    exam,
    state,
    failed: !locked && (failed || (!forgot && audio.broken)),
    // Sound has come at the slow speed.
    heardSlowly: slow && state === "playing" && sounded,
    // The sound is held until more of the file arrives.
    waiting: locked ? exam.waiting : audio.waiting,
    // A line picked and not yet played.
    picked: !locked && from !== null,
    setExam: (on: boolean) => {
      exam.reset();
      setExamOn(on);
      forget();
      if (on) setSlow(false);
    },
    toggle: () => {
      if (locked) exam.start();
      else if (audio.state === "playing") audio.stop();
      else if (from === null && element === "paused" && !failed)
        // The first start may have been cut off before anything sounded.
        void audio.resume().then((result) => {
          if (result === "played") setSounded(true);
        });
      else void playFrom(from ?? kept ?? 0);
    },
    // The screen moves on from the controls.
    pause: audio.stop,
    // Stops, and forgets the place. The speed and Exam conditions stay.
    rewind: () => {
      audio.stop();
      forget();
    },
    toggleSpeed: () => {
      if (locked) return;
      setSlow(!slow);
      audio.setRate(slow ? 1 : SLOW_RATE);
    },
    // The line being heard again, or the one before if it has just begun.
    replayLine: () => {
      if (locked) return;
      const back = position - startOf(line) <= JUST_STARTED ? 1 : 0;
      void playFrom(startOf(Math.max(0, line - back)));
    },
    seek: (index: number) => {
      if (locked) return;
      if (audio.state === "playing") audio.seek(startOf(index));
      else setFrom(startOf(index));
    },
  };
}

export type ClipPlayer = ReturnType<typeof useClipPlayer>;
