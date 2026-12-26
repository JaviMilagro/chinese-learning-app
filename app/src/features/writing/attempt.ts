// What one character's Trace and Recall count, and what is stored of them
// (docs/writing.md §5).

import type { ReviewItem, ReviewUpdate } from "../../data/functions";
import type { CharacterCard } from "../../lib/content-types";
import {
  isMastered,
  isMistake,
  NEW_STATE,
  schedule,
  traceNeededHelp,
  writingRating,
  type Rating,
} from "../../lib/srs";

export interface Traced {
  mistakes: number;
  // Each stroke that was hinted, once, however often it started over.
  hinted: readonly number[];
  // A stroke was drawn, right or wrong.
  drew: boolean;
  animatedAfterStart: boolean;
}

export const NOT_TRACED: Traced = {
  mistakes: 0,
  hinted: [],
  drew: false,
  animatedAfterStart: false,
};

export interface Recalled {
  mistakes: number;
  gaveUp: boolean;
  // Null until the recall ends the first time. Later tries are practice.
  stored: Rating | null;
  // The days until it comes back, once stored.
  days: number;
}

export const NOT_RECALLED: Recalled = {
  mistakes: 0,
  gaveUp: false,
  stored: null,
  days: 0,
};

export const needsHelp = (trace: Traced) =>
  traceNeededHelp({
    autoHints: trace.hinted.length,
    animationPlayedAfterStart: trace.animatedAfterStart,
    mistakes: trace.mistakes,
  });

// docs/writing.md §5.3: a mastered character goes straight to Recall.
export const skipsTrace = (item: ReviewItem | undefined) =>
  item !== undefined && isMastered(item) && !isMistake(item.lastRating);

const DAY = 86_400_000;

// The rating a character got since its session started, from this page or any
// other: its last review is later than the one it had then (`was`, 0 for none),
// and not from before the start. A day is allowed there, for a device whose
// clock is ahead: the server keeps a review at its own time, which is earlier.
export function ratedSince(
  item: ReviewItem | undefined,
  was: number,
  since: string,
): { rating: Rating; days: number } | undefined {
  const at = Date.parse(item?.lastReviewedAt ?? "");
  if (!item?.lastRating || !(at > was && at >= Date.parse(since) - DAY))
    return undefined;
  return { rating: item.lastRating, days: item.intervalDays };
}

export const strokeOf = (stroke: number, total: number | undefined) =>
  `Stroke ${String(stroke + 1)} of ${String(total)}`;

export function review(
  card: CharacterCard,
  item: ReviewItem | undefined,
  trace: Traced,
  recall: Pick<Recalled, "mistakes" | "gaveUp">,
  now: Date,
): ReviewUpdate & { lastRating: Rating } {
  const rating = writingRating({
    recallMistakes: recall.mistakes,
    gaveUp: recall.gaveUp,
    traceNeededHelp: needsHelp(trace),
  });
  return {
    ...schedule(item ?? NEW_STATE, rating, now),
    lastRating: rating,
    kind: "character",
    itemKey: card.char,
    level: item?.level ?? card.level,
  };
}

// Some sentences print the answer beside its gap, as 爸 in 爸爸: each is a gap.
export const aroundTheGaps = (text: string, char: string) => text.split(char);
