// docs/srs.md, Right days: what the app shows of unsent writes is what
// put_reviews will keep of them (supabase/migrations/0007_right_days.sql,
// whose test runs the same cases).

import { expect, test } from "vitest";
import vectors from "../../../shared/test-vectors/right-days.json";
import {
  lostStates,
  mergedRow,
  withoutLost,
  type ReviewRow,
  type UpdateRow,
} from "./rows";

const send = (write: object) => {
  const sent: Record<string, unknown> = {
    kind: "word",
    item_key: "词|cí",
    level: 1,
    ...vectors.item,
    ...write,
  };
  if (sent.olderApp) {
    delete sent.right_dates;
    delete sent.missed_date;
  }
  delete sent.olderApp;
  return sent as unknown as UpdateRow;
};

const instant = (value: unknown) =>
  typeof value === "string" && value.includes("T") ? Date.parse(value) : value;

test.each(vectors.cases)("$name", (testCase) => {
  const { writes, anyOrder, expect: want } = testCase;
  const base = "base" in testCase ? testCase.base : [];
  const orders = anyOrder ? [writes, writes.toReversed()] : [writes];
  for (const order of orders) {
    const row = [...(base ?? []), ...order].reduce<ReviewRow | undefined>(
      (old, write) => mergedRow(old, send(write)) ?? old,
      undefined,
    );
    if (want === null) expect(row).toBeUndefined();
    else
      for (const [name, value] of Object.entries(want))
        expect(instant(row?.[name as keyof ReviewRow]), name).toEqual(
          instant(value),
        );
  }
});

// docs/srs.md, State per item: the answers of a write are not lost with the
// state it was built on.
// A start no row has: see toUpdateRow.
const NO_START = "1970-01-01T00:00:00.000Z";

test("a write built on a refused state still brings its days", () => {
  const built = send({
    based_on: "2026-01-02T00:00:00Z",
    last_reviewed_at: "2026-01-03T00:00:00Z",
    last_rating: "good",
    right_dates: ["2026-01-03"],
  });
  const plain = send({
    item_key: "无|wú",
    based_on: "2026-01-02T00:00:00Z",
  });
  const lost = new Set([
    `word 词|cí ${String(Date.parse("2026-01-02T00:00:00Z"))}`,
    `word 无|wú ${String(Date.parse("2026-01-02T00:00:00Z"))}`,
  ]);
  const write = { fn: "put_reviews", args: { p_items: [built, plain] } };
  const left = withoutLost(write, lost);
  expect(left?.args.p_items).toEqual([
    { ...built, days_only: true, started_at: NO_START },
  ]);
  // Left as it is when looked at again, and it brought no state to be refused.
  expect(left && withoutLost(left, lost)).toBe(left);
  expect(
    lostStates(left?.args.p_items as UpdateRow[], [
      send({ last_reviewed_at: "2026-01-09T00:00:00Z" }),
    ]),
  ).toEqual([]);
});

test("a miss alone is kept too", () => {
  const miss = send({
    based_on: "2026-01-02T00:00:00Z",
    missed_date: "2026-01-03",
  });
  const lost = new Set([
    `word 词|cí ${String(Date.parse("2026-01-02T00:00:00Z"))}`,
  ]);
  const write = { fn: "put_reviews", args: { p_items: [miss] } };
  expect(withoutLost(write, lost)?.args.p_items).toEqual([
    { ...miss, days_only: true, started_at: NO_START },
  ]);
});

// An app from before may still have an Again to send when the new one opens: it
// is dated as put_reviews will date it, so that nothing is promoted over it.
test("an old app's Again that waits takes the days at once", () => {
  const three = send({
    reps: 1,
    interval_days: 2,
    last_rating: "good",
    last_reviewed_at: "2026-01-02T00:00:00Z",
    right_dates: ["2026-01-01", "2026-01-02", "2026-01-03"],
  }) as ReviewRow;
  const again = send({
    olderApp: true,
    reps: 0,
    interval_days: 1,
    last_rating: "again",
    last_reviewed_at: "2026-01-04T23:00:00Z",
  });
  expect(mergedRow(three, again)).toMatchObject({
    missed_date: "2026-01-04",
    right_dates: [],
  });
});
