// docs/srs.md, Words mastered by playing: two or three devices play one word
// without hearing of each other, and their writes arrive in any order. Each
// sends as its outbox does (data/outbox, withoutLost), and the server is
// mergedRow, which the shared cases hold to put_reviews.

import { expect, test } from "vitest";
import {
  answerMiss,
  answerRight,
  localDate,
  NEW_STATE,
  schedule,
  type Rating,
  type SrsState,
} from "../lib/srs";
import {
  lostStates,
  mergedRow,
  toUpdateRow,
  withoutLost,
  type ReviewRow,
  type UpdateRow,
} from "./rows";

const RATINGS: Rating[] = ["again", "hard", "good", "easy"];

function generator(seed: number) {
  let state = seed;
  const below = (n: number) =>
    (state = (state * 48271) % 2147483647) % Math.max(1, n);
  return { below };
}

const sent = (state: SrsState) =>
  toUpdateRow({ ...state, kind: "word", itemKey: "词|cí", level: 1 });

const stateOf = (row: ReviewRow): SrsState => ({
  reps: row.reps,
  intervalDays: row.interval_days,
  ease: row.ease,
  lapses: row.lapses,
  startedAt: row.started_at,
  lastRating: row.last_rating,
  lastReviewedAt: row.last_reviewed_at,
  dueAt: row.due_at,
  rightDates: row.right_dates ?? [],
  missedDate: row.missed_date ?? null,
  ...(row.mastered_by && {
    masteredBy: row.mastered_by,
    masteredOn: row.mastered_on ?? null,
  }),
});

const march = (day: number, hour: number) => new Date(2026, 2, day, hour);

// What one device writes over some days, from the row it last read.
function played(read: ReviewRow, random: ReturnType<typeof generator>) {
  const writes: UpdateRow[] = [];
  const rated = new Set<string>();
  let row = read;
  let time = march(3, 8);
  for (let events = 1 + random.below(4); events > 0; events--) {
    time = new Date(time.getTime() + (1 + random.below(40)) * 3_600_000);
    const state = stateOf(row);
    const kind = random.below(5);
    let next: SrsState | null;
    if (kind < 2) next = answerRight(state, time, "pairs");
    else if (kind < 4) next = answerMiss(state, time);
    else {
      next = schedule(state, RATINGS[random.below(4)] as Rating, time);
      rated.add(time.toISOString());
    }
    if (!next) continue;
    const write = sent(next);
    writes.push(write);
    row = mergedRow(row, write) ?? row;
  }
  return { writes, rated };
}

// Days 1 and 2 are on every device; the word is new to Review, or reviewed.
function base(reviewed: boolean): ReviewRow {
  const start: SrsState = reviewed
    ? schedule(NEW_STATE, "good", march(1, 7))
    : NEW_STATE;
  let row = mergedRow(
    undefined,
    sent({ ...start, startedAt: null }),
  ) as ReviewRow;
  for (const day of [1, 2]) {
    const next = answerRight(stateOf(row), march(day, 9), "pairs") as SrsState;
    row = mergedRow(row, sent(next)) as ReviewRow;
  }
  return row;
}

function run(seed: number) {
  const random = generator(seed);
  const read = base(random.below(2) === 1);
  const devices = Array.from({ length: 2 + random.below(2) }, () => ({
    ...played(read, random),
    lost: new Set<string>(),
  }));
  const rated = new Set(devices.flatMap((d) => [...d.rated]));
  let server = read;
  let waiting = devices.filter((d) => d.writes.length);
  while (waiting.length) {
    const device = waiting[random.below(waiting.length)] as (typeof devices)[0];
    const write = device.writes.shift() as UpdateRow;
    const out = withoutLost(
      { fn: "put_reviews", args: { p_items: [write] } },
      device.lost,
    );
    if (out) {
      const items = out.args.p_items;
      for (const item of items) server = mergedRow(server, item) ?? server;
      for (const state of lostStates(items, [server])) device.lost.add(state);
    }
    check(server, rated, seed);
    waiting = devices.filter((d) => d.writes.length);
  }
}

function check(row: ReviewRow, rated: ReadonlySet<string>, seed: number) {
  const days = row.right_dates?.length ?? 0;
  if (row.mastered_by === "days")
    expect(days, `seed ${String(seed)}: mastered`).toBe(3);
  const missed = row.missed_date;
  // A schedule a rating in Review set is its own: Again is due tomorrow.
  const fromReview = rated.has(row.last_reviewed_at ?? "");
  if (!missed || days > 0 || fromReview) return;
  const due = new Date(row.due_at ?? 0);
  expect(localDate(due) <= missed, `seed ${String(seed)}: due`).toBe(true);
}

test("no order of two or three devices breaks the rules of a miss", () => {
  for (let seed = 1; seed <= 4000; seed++) run(seed);
});
