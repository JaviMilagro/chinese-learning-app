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

  const duration = lines.at(-1)?.endSec ?? 0;
  const locked = examOn && exam.phase !== "done";
  const rate = slow ? SLOW_RATE : 1;
  // The exam has played it, and nothing was done with it since.
  const untouched = examOn && !locked && from === null && kept === null;
  const reached =
    audio.state === "ended"
      ? 0
      : audio.state === "idle"
        ? null
        : audio.position;
  if (!locked && reached !== null && reached !== kept) setKept(reached);
  // A picked line is done with once the element plays, whoever started it.
  if (from !== null && audio.state === "playing") setFrom(null);
  // Another question starts over, as its exam does. Last, so that it wins.
  const [about, setAbout] = useState(question);
  if (about !== question) {
    setAbout(question);
    setFrom(null);
    setKept(null);
    setFailed(false);
  }
  const state: AudioState = locked ? "idle" : audio.state;
  const position = Math.min(
    duration,
    locked
      ? (exam.heard ?? duration)
      : untouched
        ? duration
        : (from ??
          (audio.state === "ended"
            ? duration
            : audio.state === "idle"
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

  const playFrom = async (second: number) => {
    setKept(second);
    setFailed(false);
    const result = await audio.play(audioUrl(clip), { rate, from: second });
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
    failed: !locked && (failed || audio.broken),
    // The sound is held until more of the file arrives.
    waiting: locked ? exam.waiting : audio.waiting,
    // A line picked and not yet played.
    picked: !locked && from !== null,
    setExam: (on: boolean) => {
      exam.reset();
      setExamOn(on);
      setFrom(null);
      setKept(null);
      setFailed(false);
      if (on) setSlow(false);
    },
    toggle: () => {
      if (locked) exam.start();
      else if (audio.state === "playing") audio.stop();
      else if (from === null && audio.state === "paused" && !failed)
        void audio.resume();
      else void playFrom(from ?? kept ?? 0);
    },
    // The screen moves on from the controls.
    pause: audio.stop,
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
