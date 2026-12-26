// Spaced repetition: docs/srs.md, the one rule for every scheduled item.

export type Rating = "again" | "hard" | "good" | "easy";
export type Status = "new" | "mistake" | "due" | "mastered" | "learning";

// docs/srs.md, State per item. Times are ISO strings, and a stored one is passed
// on untouched: put_reviews compares lastReviewedAt down to the microsecond.
export interface SrsState {
  reps: number;
  intervalDays: number;
  ease: number;
  lapses: number;
  startedAt: string | null;
  lastRating: Rating | null;
  lastReviewedAt: string | null;
  dueAt: string | null;
  // The lastReviewedAt of the state this one was computed from, null if it had
  // none. The functions here set it; the store is refused if a later review is
  // there (docs/srs.md, State per item).
  basedOn?: string | null;
}

export const NEW_STATE: Readonly<SrsState> = {
  reps: 0,
  intervalDays: 0,
  ease: 2.5,
  lapses: 0,
  startedAt: null,
  lastRating: null,
  lastReviewedAt: null,
  dueAt: null,
};

const MAX_INTERVAL_DAYS = 180;
const MASTERED_DAYS = 21;
const REQUEUE_GAP = 3;
const MAX_RETRIES = 3;

// The start of the learner's local day, `days` days after the day of `now`.
function startOfDay(now: Date, days: number): string {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days,
  ).toISOString();
}

// docs/srs.md, State per item: a phone whose clock is behind keeps the stored
// time, or put_reviews would drop the review. ">=" keeps its microseconds too.
function reviewedAt(last: string | null, now: Date): string {
  return last !== null && new Date(last) >= now ? last : now.toISOString();
}

// docs/srs.md, Next review. Ease is worked in hundredths so that a half is an
// exact half: 25 × 2.3 is 57.4999… in floating point and would round down.
export function schedule(state: SrsState, rating: Rating, now: Date): SrsState {
  const { reps, intervalDays: interval, lapses } = state;
  const ease = Math.round(state.ease * 100);
  const learned = reps >= 1;
  const atLeast = (min: number, days: number) =>
    Math.min(MAX_INTERVAL_DAYS, Math.max(min, Math.round(days)));
  const good = learned ? atLeast(interval + 1, (interval * ease) / 100) : 2;
  const next = {
    again: { days: 1, ease: ease - 20 },
    hard: {
      days: learned ? atLeast(interval + 1, (interval * 12) / 10) : 1,
      ease: ease - 15,
    },
    good: { days: good, ease },
    easy: {
      days: learned ? atLeast(good + 1, (interval * ease * 13) / 1000) : 4,
      ease: ease + 15,
    },
  }[rating];
  return {
    reps: rating === "again" ? 0 : reps + 1,
    intervalDays: next.days,
    ease: Math.min(280, Math.max(130, next.ease)) / 100,
    lapses: rating === "again" && learned ? lapses + 1 : lapses,
    startedAt: state.startedAt ?? now.toISOString(),
    lastRating: rating,
    lastReviewedAt: reviewedAt(state.lastReviewedAt, now),
    dueAt: startOfDay(now, next.days),
    basedOn: state.lastReviewedAt,
  };
}

export function previewIntervals(state: SrsState): Record<Rating, number> {
  // Intervals do not depend on the date.
  const days = (rating: Rating) =>
    schedule(state, rating, new Date()).intervalDays;
  return {
    again: days("again"),
    hard: days("hard"),
    good: days("good"),
    easy: days("easy"),
  };
}

// docs/srs.md, Vocabulary Learn, "Add to review": started, unrated, due
// tomorrow. An item already started keeps its schedule.
export function addToReview(state: SrsState, now: Date): SrsState {
  if (state.startedAt !== null) return state;
  return {
    ...state,
    startedAt: now.toISOString(),
    dueAt: startOfDay(now, 1),
    basedOn: state.lastReviewedAt,
  };
}

export const isDue = (dueAt: string | null, now: Date) =>
  dueAt !== null && new Date(dueAt) <= now;

// docs/srs.md, Vocabulary Word quiz: a missed word becomes due now.
export function pullForward(state: SrsState, now: Date): SrsState {
  if (state.startedAt === null || isDue(state.dueAt, now)) return state;
  return {
    ...state,
    dueAt: now.toISOString(),
    basedOn: state.lastReviewedAt,
  };
}

// Progress bars count this, whatever the status.
export function isMastered(state: SrsState): boolean {
  return state.intervalDays >= MASTERED_DAYS;
}

// docs/srs.md, Status: what stays in a section's list of mistakes.
export const isMistake = (rating: Rating | null) =>
  rating === "again" || rating === "hard";

// docs/srs.md, Status: the first line that fits.
export function status(state: SrsState, now: Date): Status {
  if (state.startedAt === null) return "new";
  if (isMistake(state.lastRating)) return "mistake";
  if (isDue(state.dueAt, now)) return "due";
  return isMastered(state) ? "mastered" : "learning";
}

// docs/srs.md, Writing: "Trace needed help".
export function traceNeededHelp(trace: {
  autoHints: number;
  animationPlayedAfterStart: boolean;
  mistakes: number;
}): boolean {
  return (
    trace.autoHints > 0 ||
    trace.animationPlayedAfterStart ||
    trace.mistakes >= 3
  );
}

// docs/srs.md, How each section picks the rating: Writing.
export function writingRating(attempt: {
  recallMistakes: number;
  gaveUp: boolean;
  traceNeededHelp: boolean;
}): Rating {
  const { recallMistakes, gaveUp, traceNeededHelp: helped } = attempt;
  if (gaveUp || recallMistakes >= 5) return "again";
  if (recallMistakes >= 3 || (recallMistakes >= 1 && helped)) return "hard";
  if (recallMistakes >= 1 || helped) return "good";
  return "easy";
}

// docs/srs.md, How each section picks the rating: Listening. Transcript stages
// are docs/listening.md §4.4: 0 hidden, 1–2 hanzi or pinyin, 3 English.
export function listeningRating(attempt: {
  missedQuestions: number;
  transcriptStage: 0 | 1 | 2 | 3;
  slowSpeed: boolean;
}): Rating {
  if (attempt.missedQuestions > 0) return "again";
  if (attempt.transcriptStage === 3) return "hard";
  return attempt.transcriptStage > 0 || attempt.slowSpeed ? "good" : "easy";
}

// docs/vocabulary.md, In-session re-queuing: the card just rated Again, at
// `index`, comes back after 3 more cards (or last), at most 3 times. Retries are
// counted from the queue itself.
export function requeue<T>(queue: readonly T[], index: number): readonly T[] {
  const card = queue[index];
  if (card === undefined) throw new RangeError(`no card at ${String(index)}`);
  const shown = queue.slice(0, index + 1).filter((c) => c === card).length;
  if (shown > MAX_RETRIES) return queue;
  return queue.toSpliced(index + 1 + REQUEUE_GAP, 0, card);
}

// docs/vocabulary.md, Due-date wording, for a due date and for a rating button.
export function formatDays(days: number): string {
  if (days <= 0) return "today";
  return days === 1 ? "tomorrow" : `in ${String(days)} days`;
}

// Counted in calendar days, so a 23-hour day at a clock change is still one day.
export function daysUntil(dueAt: string, now: Date): number {
  const day = (d: Date) =>
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  return day(new Date(dueAt)) - day(now);
}

export const formatDue = (dueAt: string, now: Date) =>
  formatDays(daysUntil(dueAt, now));
