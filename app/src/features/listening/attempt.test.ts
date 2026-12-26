// What the last answer stores: docs/listening.md §4.4, docs/srs.md.

import { expect, test } from "vitest";
import type { ReviewItem } from "../../data/functions";
import { NEW_STATE } from "../../lib/srs";
import { finish, newAttempt } from "./attempt";
import { clipById, type Clip } from "./clips";

const clip = clipById("hsk1-rest") as Clip;
const right = clip.questions.map((question) => question.correct);
const oneMissed = right.map((pick, i) => (i === 0 ? (pick + 1) % 3 : pick));

const begun = new Date(2026, 2, 10, 12);
const later = new Date(2026, 2, 10, 13);
const day = (date: number) => new Date(2026, 2, date).toISOString();
const row = (dueAt: string): ReviewItem => ({
  ...NEW_STATE,
  kind: "clip",
  itemKey: clip.id,
  level: 1,
  source: "level",
  savedAt: null,
  savedAtLevel: null,
  snapshot: null,
  reps: 1,
  intervalDays: 2,
  startedAt: day(1),
  lastRating: "good",
  lastReviewedAt: day(8),
  dueAt,
});

const ended = (
  before: ReviewItem | null,
  picks: readonly (number | null)[],
  help: { stage?: 0 | 1 | 2 | 3; slow?: boolean } = {},
) => finish({ ...newAttempt(before, begun), picks, ...help }, clip, later);

test.each([
  ["no help", {}, "easy"],
  ["slow speed", { slow: true }, "good"],
  ["pinyin", { stage: 2 }, "good"],
  ["English", { stage: 3 }, "hard"],
] as const)("a clip with no row, all right with %s", (_, help, rating) => {
  const { writes, result } = ended(null, right, help);
  expect(writes).toMatchObject([
    { kind: "clip", itemKey: clip.id, level: 1, lastRating: rating },
  ]);
  expect(result).toEqual({ rated: true, dueAt: writes[0]?.dueAt });
});

test("a due clip is rated on the schedule it had", () => {
  const { writes } = ended(row(day(10)), oneMissed);
  expect(writes).toMatchObject([
    { lastRating: "again", dueAt: day(11), basedOn: day(8) },
  ]);
});

test("due is told by the moment the attempt began", () => {
  // Due between the first question and the last: it was not due when begun.
  const soon = new Date(2026, 2, 10, 12, 30).toISOString();
  expect(ended(row(soon), right)).toEqual({
    writes: [],
    result: { rated: false, dueAt: soon },
  });
});

test("practice brings a missed clip forward and rates nothing", () => {
  const { writes, result } = ended(row(day(20)), oneMissed);
  expect(writes).toMatchObject([
    {
      kind: "clip",
      lastRating: "good",
      reps: 1,
      intervalDays: 2,
      lastReviewedAt: day(8),
      dueAt: later.toISOString(),
    },
  ]);
  expect(result).toEqual({ rated: false, dueAt: later.toISOString() });
});

test("practice with all right writes nothing", () => {
  expect(ended(row(day(20)), right)).toEqual({
    writes: [],
    result: { rated: false, dueAt: day(20) },
  });
});

test("a skipped question is a missed one", () => {
  const skipped = right.map((pick, i) => (i === 0 ? null : pick));
  expect(ended(row(day(10)), skipped).writes).toMatchObject([
    { lastRating: "again" },
  ]);
  expect(ended(row(day(20)), skipped).writes).toMatchObject([
    { dueAt: later.toISOString() },
  ]);
});
