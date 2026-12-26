// A review session: which words it shows, in what order, and what each answer
// stores (docs/vocabulary.md 5.3 and 9.3 to 9.4, docs/srs.md).

import type { ReviewItem, ReviewUpdate } from "../../data/functions";
import {
  isDue,
  previewIntervals,
  requeue,
  schedule,
  type Rating,
  type SrsState,
} from "../../lib/srs";
import type { Card } from "../../lib/words";
import { shownWord } from "./shownWord";

const CAP = 20;

export type ReviewWord = ReturnType<typeof shownWord>;

// The level of the word, or the one it was saved at: a saved word above the
// learner's level is still theirs to practise.
const within = (item: ReviewItem, level: number) =>
  item.level <= level ||
  (item.savedAtLevel !== null && item.savedAtLevel <= level);

// Saved and never studied.
const isNew = (item: ReviewItem) =>
  item.startedAt === null && item.savedAt !== null;

// Every word waiting: those due, the shortest interval first and the longest
// overdue within it, then the saved ones never studied, the newest first. The
// ids in `first` (the quiz's missed words) lead, in their order.
export function reviewWords(
  items: readonly ReviewItem[],
  level: number,
  cards: readonly Card[],
  now: Date,
  first: readonly string[] = [],
): ReviewWord[] {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const place = (item: ReviewItem) => {
    const at = first.indexOf(item.itemKey);
    return at === -1 ? first.length : at;
  };
  return items
    .filter(
      (item) => within(item, level) && (isNew(item) || isDue(item.dueAt, now)),
    )
    .toSorted(
      (a, b) =>
        place(a) - place(b) ||
        Number(isNew(a)) - Number(isNew(b)) ||
        a.intervalDays - b.intervalDays ||
        String(a.dueAt).localeCompare(String(b.dueAt)) ||
        String(b.savedAt).localeCompare(String(a.savedAt)),
    )
    .map((item) => shownWord(item, byId.get(item.itemKey)));
}

// What Today says of the words waiting.
export function waitingLine(words: readonly ReviewWord[], now: Date) {
  const today = new Date(now).setHours(0, 0, 0, 0);
  const saved = words.filter(({ item }) => isNew(item)).length;
  const overdue = words.filter(
    ({ item }) => !isNew(item) && Date.parse(String(item.dueAt)) < today,
  ).length;
  const due = words.length - saved - overdue;
  // As the prototype estimates it, three words a minute, for one session.
  const minutes = Math.max(1, Math.round(Math.min(words.length, CAP) / 3));
  return [
    overdue > 0 && `${String(overdue)} overdue`,
    due > 0 && `${String(due)} due today`,
    saved > 0 && `${String(saved)} saved`,
    words.length > 0 && `~${String(minutes)} min`,
  ]
    .filter(Boolean)
    .join(" · ");
}

// When the next word falls due, if one is scheduled.
export function nextDue(items: readonly ReviewItem[], level: number) {
  return (
    items
      .filter((item) => within(item, level))
      .flatMap((item) => item.dueAt ?? [])
      .toSorted((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null
  );
}

export interface Session {
  queue: readonly ReviewWord[];
  // The card on screen; the session is over once it passes the end.
  at: number;
  // One for each word rated, with what was stored.
  rated: readonly { itemKey: string; rating: Rating; state: SrsState }[];
}

export const startSession = (words: readonly ReviewWord[]): Session => ({
  queue: words.slice(0, CAP),
  at: 0,
  rated: [],
});

// The words still to come, those with a gap first and the rest in their order.
// A word coming back after "Again" keeps its place, three cards on.
export function gapsFirst(
  session: Session,
  hasGap: (word: ReviewWord) => boolean,
): Session {
  const { queue, at } = session;
  const held = (word: ReviewWord, i: number) =>
    i < at || (i > at && queue.indexOf(word) < i);
  const moving = queue.filter((word, i) => !held(word, i));
  const order = [
    ...moving.filter(hasGap),
    ...moving.filter((word) => !hasGap(word)),
  ].values();
  return {
    ...session,
    queue: queue.map((word, i) =>
      held(word, i) ? word : (order.next().value ?? word),
    ),
  };
}

// How many times the card on screen has been shown before: 0 the first time.
export function retryOf({ queue, at }: Session) {
  return queue.slice(0, at).filter((word) => word === queue[at]).length;
}

// The words that are done: shown, and not coming back.
export function finished({ queue, at }: Session): ReadonlySet<string> {
  const ahead = new Set(queue.slice(at));
  return new Set(
    queue
      .slice(0, at)
      .filter((word) => !ahead.has(word))
      .map((word) => word.item.itemKey),
  );
}

function current({ queue, at }: Session): ReviewWord {
  const word = queue[at];
  if (!word) throw new RangeError("the session is over");
  return word;
}

// What the four buttons say. A retry is not rescheduled, so all say tomorrow.
export function buttonDays(session: Session): Record<Rating, number> {
  return retryOf(session) > 0
    ? { again: 1, hard: 1, good: 1, easy: 1 }
    : previewIntervals(current(session).item);
}

// The answer to the card on screen: the next session, and what to store. The
// state rated is the one the session holds, which is the one that was shown.
export function answer(
  session: Session,
  rating: Rating,
  now: Date,
): { session: Session; update: ReviewUpdate | null } {
  const { item } = current(session);
  const queue =
    rating === "again" ? requeue(session.queue, session.at) : session.queue;
  const next = { ...session, queue, at: session.at + 1 };
  if (retryOf(session) > 0) return { session: next, update: null };
  const state = schedule(item, rating, now);
  const { itemKey, level } = item;
  return {
    session: { ...next, rated: [...next.rated, { itemKey, rating, state }] },
    update: { ...state, kind: "word", itemKey, level },
  };
}
