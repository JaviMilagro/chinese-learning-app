// What the controls of a clip say, the same wherever a clip is played
// (docs/listening.md §8).

import type { useExamPlayback } from "./useExamPlayback";

type Exam = ReturnType<typeof useExamPlayback>;

export const LOADING = "Loading…";
export const COULD_NOT_PLAY = "Could not play · tap play to try again";

// The status of exam plays under way, or null before the first and after the
// last, which each screen words its own way.
export function examWords({ phase, play, plays, quiet }: Exam) {
  const of = `${String(play)} of ${String(plays)}`;
  if (phase === "playing") return `Playing… ${of}`;
  if (phase === "quiet") return `Pause before play ${of} · ${String(quiet)} s`;
  if (phase === "interrupted") return "Interrupted · tap play to go on";
  return phase === "failed" ? COULD_NOT_PLAY : null;
}

// The name of the play button in exam conditions.
export function examPlayName({ phase }: Exam) {
  if (phase === "interrupted") return "Go on with the clip";
  if (phase === "playing" || phase === "quiet")
    return "Playing in exam conditions, no pause";
  return "Start exam playback";
}
