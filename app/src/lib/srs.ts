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
  // Words only (docs/srs.md, Right days). The local dates, "YYYY-MM-DD", on
  // which the word was answered right in a game or the quiz, three at most, and
  // the local date of its last miss or Again. Absent is none.
  rightDates?: readonly string[];
  missedDate?: string | null;
  // How and on which local date the word was mastered without a review: "days",
  // by three right days, or "known", by "Words I know" or once missed on a
  // device that held it as mastered. A review leaves neither.
  masteredBy?: "days" | "known" | null;
  masteredOn?: string | null;
  // Set by the functions here on a write that only adds to those two: the
  // server leaves the schedule of its row as it is.
  daysOnly?: boolean;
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

// docs/srs.md, Right days.
export const RIGHT_DAYS = 3;
// A word's first right day: Review asks it after these days.
const UNREVIEWED_DAYS = 4;
// A word marked as known is due on a day this far ahead, the first to the last.
export const KNOWN_FROM = 21;
export const KNOWN_TO = 60;

// The game in which a word was answered. Tones and Build the sentence count for
// nothing here.
export type MasteryGame = "bubbles" | "pairs" | "quiz";

// The learner's local date, which is what a right day and a miss are told by.
export function localDate(now: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${String(now.getFullYear()).padStart(4, "0")}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

// The right days that count: those after the last miss, the oldest first.
export function rightDays({ rightDates, missedDate }: SrsState): string[] {
  return [...new Set(rightDates)]
    .filter((date) => !missedDate || date > missedDate)
    .sort()
    .slice(-RIGHT_DAYS);
}

// What a write keeps of the state it starts from.
const kept = (state: SrsState): SrsState => ({
  reps: state.reps,
  intervalDays: state.intervalDays,
  ease: state.ease,
  lapses: state.lapses,
  startedAt: state.startedAt,
  lastRating: state.lastRating,
  lastReviewedAt: state.lastReviewedAt,
  dueAt: state.dueAt,
  rightDates: rightDays(state),
  missedDate: state.missedDate ?? null,
  ...(state.masteredBy && {
    masteredBy: state.masteredBy,
    masteredOn: state.masteredOn,
  }),
  basedOn: state.lastReviewedAt,
});

// The third right day: mastered, and checked in 21 days. It counts as reviewed
// once, so that Good at the check gives a longer interval.
function mastered(state: SrsState, now: Date): SrsState {
  return {
    ...state,
    reps: Math.max(1, state.reps),
    intervalDays: MASTERED_DAYS,
    lastRating: "good",
    lastReviewedAt: reviewedAt(state.lastReviewedAt, now),
    dueAt: startOfDay(now, MASTERED_DAYS),
    masteredBy: "days",
    masteredOn: localDate(now),
  };
}

// Whether only the third right day is left, which Bubbles cannot give.
export const awaitsThird = (state: SrsState) =>
  rightDays(state).length === RIGHT_DAYS - 1;

// The first answer to a word in a round was right. Null when that changes
// nothing: the word already has today, was missed today, or has two days and the
// game is Bubbles, which cannot give the third.
export function answerRight(
  state: SrsState,
  now: Date,
  game: MasteryGame,
): SrsState | null {
  const today = localDate(now);
  const days = rightDays(state);
  // A later date than today's is a clock that was set back: no day for it.
  if ((state.missedDate ?? "") >= today || (days.at(-1) ?? "") >= today)
    return null;
  if (days.length >= RIGHT_DAYS) return null;
  if (game === "bubbles" && awaitsThird(state)) return null;
  const next = { ...kept(state), rightDates: [...days, today] };
  if (state.startedAt === null)
    return {
      ...next,
      startedAt: now.toISOString(),
      dueAt: startOfDay(now, UNREVIEWED_DAYS),
    };
  if (
    next.rightDates.length === RIGHT_DAYS &&
    state.intervalDays < MASTERED_DAYS
  )
    return mastered(next, now);
  // Before its first review a right day puts it off again, unless it was missed
  // and is waiting there.
  return state.lastReviewedAt === null && !state.missedDate
    ? { ...next, dueAt: startOfDay(now, UNREVIEWED_DAYS) }
    : { ...next, daysOnly: true };
}

// The first answer was wrong. Null for a word not started, which stays new:
// there is nothing to store.
export function answerMiss(state: SrsState, now: Date): SrsState | null {
  if (state.startedAt === null) return null;
  const today = localDate(now);
  const missedDate =
    (state.missedDate ?? "") > today ? (state.missedDate as string) : today;
  return {
    ...kept(state),
    rightDates: rightDays({ ...state, missedDate }),
    missedDate,
    // This device knows the word as mastered, so its miss leaves it so: the
    // mastery no longer rests on the days the miss takes.
    ...(state.masteredBy === "days" && { masteredBy: "known" as const }),
    dueAt: isDue(state.dueAt, now) ? state.dueAt : now.toISOString(),
  };
}

// A word with three right days and a short interval, as two devices can leave
// it, is mastered by the app that reads it. Null for any other.
export function promote(state: SrsState, now: Date): SrsState | null {
  if (
    state.startedAt === null ||
    state.intervalDays >= MASTERED_DAYS ||
    rightDays(state).length < RIGHT_DAYS
  )
    return null;
  return mastered(kept(state), now);
}

// "Words I know": a word not started is mastered, due on the day that is its
// turn by its place in the level, so that they do not all fall on one. Null for
// a word already started, which keeps its schedule.
export function markKnown(
  state: SrsState,
  rank: number,
  now: Date,
): SrsState | null {
  if (state.startedAt !== null) return null;
  const days = KNOWN_FROM + (rank % (KNOWN_TO - KNOWN_FROM + 1));
  return {
    ...mastered(kept(state), now),
    startedAt: now.toISOString(),
    masteredBy: "known",
    intervalDays: days,
    dueAt: startOfDay(now, days),
  };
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
    // Again takes the right days with it, or one game would master it again.
    ...(rating === "again" && { rightDates: [], missedDate: localDate(now) }),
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

// docs/srs.md, Listening: a practice attempt with a miss makes the clip due now.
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
