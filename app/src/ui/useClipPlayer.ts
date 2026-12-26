// What a learner does with a recorded clip that has lines: the practice controls,
// and Exam conditions, which lock them until the plays finish
// (docs/listening.md §2, §7.5).

import { useState } from "react";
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

export function useClipPlayer({
  clip,
  lines,
  plays,
}: {
  // The path of the full recording, as the content file holds it.
  clip: string;
  lines: readonly TrackLine[];
  // How often the exam plays it (levels.byId(level).exam.listenPlays).
  plays: number;
}) {
  const audio = useAudio();
  const exam = useExamPlayback({ clip, plays });
  const [examOn, setExamOn] = useState(false);
  const [slow, setSlow] = useState(false);
  // Where the next play starts, when a line was picked while nothing played.
  const [from, setFrom] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const duration = lines.at(-1)?.endSec ?? 0;
  const locked = examOn && exam.phase !== "done";
  const rate = slow ? SLOW_RATE : 1;
  // The exam has played it, and nothing was done with it since.
  const untouched =
    examOn && !locked && from === null && audio.state === "idle";
  const state: AudioState = locked ? "idle" : audio.state;
  const position = Math.min(
    duration,
    locked
      ? (exam.heard ?? duration)
      : untouched
        ? duration
        : (from ?? (audio.state === "ended" ? duration : audio.position)),
  );
  const line = Math.max(
    0,
    lines.findLastIndex(({ startSec }) => startSec <= position),
  );

  const playFrom = async (second: number) => {
    setFrom(null);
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
      audio.stop();
      exam.reset();
      setExamOn(on);
      setFrom(null);
      setFailed(false);
      if (on) setSlow(false);
    },
    toggle: () => {
      if (locked) exam.start();
      else if (audio.state === "playing") audio.stop();
      else if (from === null && audio.state === "paused" && !failed)
        void audio.resume();
      else void playFrom(from ?? 0);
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
