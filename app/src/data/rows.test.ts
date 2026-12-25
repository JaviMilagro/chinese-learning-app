// Telling what the server did not take from what it did (docs/srs.md, State per
// item: a copy that is behind).

import { expect, test, vi } from "vitest";
import { fakeSupabase } from "./fake-supabase";
import { openOutbox, type Send, type Write } from "./outbox";
import { lostStates, withoutLost, type UpdateRow } from "./rows";

const T = (day: number) => `2026-05-0${String(day)}T00:00:00+00:00`;
const item = (change: Partial<UpdateRow> = {}): UpdateRow => ({
  kind: "word",
  item_key: "爱|ài",
  level: 1,
  started_at: T(1),
  reps: 2,
  interval_days: 5,
  ease: 2.5,
  lapses: 1,
  last_rating: "good",
  last_reviewed_at: T(3),
  due_at: T(8),
  ...change,
});
const put = (...items: UpdateRow[]): Write => ({
  fn: "put_reviews",
  args: { p_items: items },
});
// The names of the states of `items`, as the server not taking them marks them.
const namesOf = (...items: UpdateRow[]) =>
  lostStates(
    items,
    items.map((i) => ({ ...i, reps: 99, last_reviewed_at: T(9) })),
  );

test.each([
  ["another number of reviews", { reps: 3 }],
  ["another interval", { interval_days: 6 }],
  ["another ease", { ease: 2.6 }],
  ["other lapses", { lapses: 2 }],
  ["another rating", { last_rating: "easy" as const }],
  ["another start", { started_at: T(2) }],
])("a row with %s is not what was sent", (_, change) => {
  const stored = item({ last_reviewed_at: T(4), ...change });
  expect(lostStates([item()], [stored])).toHaveLength(1);
});

test.each([
  ["the time capped", { last_reviewed_at: T(2) }],
  ["another due date", { last_reviewed_at: T(4), due_at: T(9) }],
  [
    "its times written another way",
    { last_reviewed_at: T(4), started_at: "2026-05-01T00:00:00Z" },
  ],
  ["the same review time", { reps: 3 }],
])("a row with %s was taken, or cannot be told apart", (_, change) => {
  expect(lostStates([item()], [item(change)])).toEqual([]);
});

test.each([
  ["another word", { item_key: "好|hǎo" }],
  ["another kind", { kind: "character" as const }],
])("a state of %s reviewed at the same time is another state", (_, other) => {
  const lost = new Set(namesOf(item()));
  const write = put(item({ ...other, based_on: T(3) }));
  expect(withoutLost(write, lost)).toBe(write);
});

test("only what was built on a state not taken is left out, and marked", () => {
  const lost = new Set(namesOf(item()));
  const built = item({ based_on: T(3), last_reviewed_at: T(4) });
  const other = item({ item_key: "好|hǎo", based_on: T(3) });
  expect(withoutLost(put(built, other), lost)).toEqual(put(other));
  expect(lost).toContain(namesOf(built)[0]);
  expect(withoutLost(put(built), lost)).toBeNull();
  const saved = { fn: "save_items", args: {} };
  expect(withoutLost(saved, lost)).toBe(saved);
});

test("every state not taken stays marked, those left out too", async () => {
  fakeSupabase();
  const first = item();
  const second = item({ item_key: "好|hǎo" });
  const sent: UpdateRow[] = [];
  const link = { open: false };
  const send: Send = ({ args }) => {
    if (!link.open) return Promise.resolve({ outcome: "retry" });
    const items = args.p_items as UpdateRow[];
    sent.push(...items);
    const refused = items.filter((i) => i === sent[0] || i.based_on === null);
    return Promise.resolve({ outcome: "sent", lost: namesOf(...refused) });
  };
  const outbox = await openOutbox("lost", send);
  const sendAll = async () => {
    await outbox.flush();
    await vi.waitFor(async () => {
      expect(await outbox.unsent()).toEqual([]);
    });
  };
  // Two answers not taken, one after the other, and an answer built on the
  // first that was waiting behind it.
  await outbox.add(put({ ...first, based_on: null }));
  await outbox.add(put({ ...second, based_on: null }));
  await outbox.add(put({ ...first, based_on: T(3), last_reviewed_at: T(4) }));
  link.open = true;
  await sendAll();
  expect(sent).toHaveLength(2);
  // Later, from screens still holding them.
  await outbox.add(put({ ...first, based_on: T(3), last_reviewed_at: T(5) }));
  await outbox.add(put({ ...first, based_on: T(4), last_reviewed_at: T(6) }));
  await outbox.add(put({ ...second, based_on: T(3), last_reviewed_at: T(7) }));
  await sendAll();
  expect(sent).toHaveLength(2);
  outbox.close();
});

// Not at the next retry, which can be minutes away: the screen would show it.
test("a write built on a state not taken goes while a retry waits", async () => {
  fakeSupabase();
  let answers = 0;
  const send: Send = () =>
    Promise.resolve(
      answers++ === 0
        ? { outcome: "sent", lost: namesOf(item()) }
        : { outcome: "retry" },
    );
  const outbox = await openOutbox("waiting", send);
  await outbox.add(put(item()));
  await outbox.add(put(item({ item_key: "好|hǎo" })));
  await outbox.flush();
  await outbox.add(put(item({ based_on: T(3), last_reviewed_at: T(4) })));
  await vi.waitFor(async () => {
    expect(await outbox.unsent()).toHaveLength(1);
  });
  outbox.close();
});
