// docs/srs.md, Which words a round takes: a mastered word counts as missed only
// where its miss came after its last review, also where both fell on one date.

import { expect, test } from "vitest";
import { mergedRow, toItem, toUpdateRow } from "../../data/rows";
import { drawWords } from "../../lib/games";
import { answerMiss, NEW_STATE, schedule, type SrsState } from "../../lib/srs";
import { rates } from "../../lib/testing";

const BEFORE = "2026-03-02T00:00:00.000Z";
const morning = new Date(2026, 2, 10, 9);
const later = new Date(2026, 2, 10, 9, 5);
const miss = (at: Date) => (state: SrsState) => answerMiss(state, at);
const review = (rating: "good" | "again") => (state: SrsState) =>
  schedule(state, rating, later);

// The row a mastered word ends with when these writes reach the server in turn,
// through the outbox's row and the server's merge.
function stored(writes: ((state: SrsState) => SrsState | null)[]) {
  let state: SrsState = {
    ...NEW_STATE,
    startedAt: BEFORE,
    reps: 2,
    intervalDays: 30,
    lastReviewedAt: BEFORE,
    dueAt: BEFORE,
  };
  const row = () =>
    toUpdateRow({ ...state, kind: "word", itemKey: "w", level: 1 });
  let kept = mergedRow(undefined, row());
  for (const write of writes) {
    state = write(state) as SrsState;
    kept = mergedRow(kept ?? undefined, row()) ?? kept;
  }
  return toItem(kept as NonNullable<typeof kept>);
}

test.each([
  ["missed and reviewed the same day", 0.05, [miss(morning), review("good")]],
  ["reviewed and missed the same day", 3, [review("good"), miss(later)]],
  ["overdue and missed", 3, [miss(morning)]],
  ["rated Again", 3, [review("again")]],
])("%s, once due again, weighs %s", (_, weight, writes) => {
  const item = stored(writes);
  const first = rates(20_000, (random) =>
    drawWords(
      ["w", "plain"].map((id) => ({ id, level: 1 })),
      {
        level: 1,
        items: [item],
        missed: new Set(),
        now: new Date(2027, 0, 1),
        random,
      },
    )
      .slice(0, 1)
      .map((w) => w.id),
  )("w");
  expect(Math.abs(first - weight / (weight + 1))).toBeLessThan(0.02);
});
