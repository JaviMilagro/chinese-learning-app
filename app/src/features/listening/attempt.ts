// One attempt at a clip's questions, and what it does to the clip's schedule
// (docs/listening.md §4.4).

import type { ReviewItem, ReviewUpdate } from "../../data/functions";
import {
  isDue,
  listeningRating,
  NEW_STATE,
  pullForward,
  schedule,
} from "../../lib/srs";
import type { Clip } from "./clips";
import type { Stage } from "./Transcript";

export interface Attempt {
  // The clip's row as the attempt began, null if it had none.
  row: ReviewItem | null;
  begun: Date;
  // The question on screen.
  index: number;
  // The option picked for each question so far, null where it was skipped.
  picks: readonly (number | null)[];
  // The deepest transcript layer shown, and whether it was heard slowly,
  // before the last answer.
  stage: Stage;
  slow: boolean;
  // Set with the last answer: whether it was rated, and when the clip is next
  // due.
  result: { rated: boolean; dueAt: string } | null;
}

export const newAttempt = (row: ReviewItem | null, now: Date): Attempt => ({
  row,
  begun: now,
  index: 0,
  picks: [],
  stage: 0,
  slow: false,
  result: null,
});

// A skipped question is a missed one.
export const missedOf = (clip: Clip, picks: Attempt["picks"]) =>
  clip.questions.filter(
    (question, i) => picks[i] !== undefined && picks[i] !== question.correct,
  );

// What the last answer stores. Rated when the clip had no row, or was due as
// the attempt began; otherwise it is practice, where only a miss counts, and
// brings the clip forward.
export function finish(
  attempt: Attempt,
  clip: Clip,
  now: Date,
): { writes: ReviewUpdate[]; result: NonNullable<Attempt["result"]> } {
  const { row, begun } = attempt;
  const missed = missedOf(clip, attempt.picks).length;
  const item = { kind: "clip", itemKey: clip.id, level: clip.level } as const;
  if (!row || isDue(row.dueAt, begun)) {
    const rating = listeningRating({
      missedQuestions: missed,
      transcriptStage: attempt.stage,
      slowSpeed: attempt.slow,
    });
    const next = schedule(row ?? NEW_STATE, rating, now);
    return {
      writes: [{ ...next, ...item }],
      result: { rated: true, dueAt: next.dueAt ?? now.toISOString() },
    };
  }
  const next = missed > 0 ? pullForward(row, now) : row;
  return {
    writes: next === row ? [] : [{ ...next, ...item }],
    result: { rated: false, dueAt: next.dueAt ?? now.toISOString() },
  };
}
