import { expect, test } from "vitest";
import type { ReviewItem } from "../../data/functions";
import { NEW_STATE, type Rating } from "../../lib/srs";
import { wordsOfLevel, type Card } from "../../lib/words";
import {
  answer,
  buttonDays,
  gapsFirst,
  nextDue,
  retryOf,
  reviewWords,
  startSession,
  waitingLine,
  type Session,
} from "./reviewRound";

const cards = (await Promise.all([1, 2].map(wordsOfLevel))).flat();
const now = new Date("2026-03-10T12:00:00Z");

const item = (at: number, more: Partial<ReviewItem> = {}): ReviewItem => ({
  ...NEW_STATE,
  kind: "word",
  itemKey: (cards[at] as Card).id,
  level: (cards[at] as Card).level,
  source: "level",
  savedAt: null,
  savedAtLevel: null,
  snapshot: null,
  reps: 1,
  intervalDays: 4,
  startedAt: "2026-03-01T00:00:00+00:00",
  lastReviewedAt: "2026-03-05T08:00:00.123456+00:00",
  dueAt: "2026-03-09T00:00:00+00:00",
  ...more,
});

// Saved from Test Me at HSK 1, above it, with no card here.
const saved = (savedAt: string): ReviewItem => ({
  ...item(0),
  ...NEW_STATE,
  itemKey: `辣${savedAt}|là`,
  level: 4,
  source: "saved_from_test",
  savedAt,
  savedAtLevel: 1,
  snapshot: { word: "辣", pinyin: "là", meanings: ["spicy"] },
});

const keys = (words: ReturnType<typeof reviewWords>) =>
  words.map((word) => word.item.itemKey);

test("due words by shortest interval, then saved ones never studied", () => {
  const long = item(1, { intervalDays: 10 });
  const short = item(2, { intervalDays: 1 });
  const overdue = item(3, {
    intervalDays: 1,
    dueAt: "2026-03-02T00:00:00+00:00",
  });
  const old = saved("2026-03-01");
  const recent = saved("2026-03-08");
  const items = [long, old, short, recent, overdue];
  expect(keys(reviewWords(items, 1, cards, now))).toEqual(
    [overdue, short, long, recent, old].map((i) => i.itemKey),
  );
});

test("neither a word not yet due nor one of a higher level waits", () => {
  const items = [
    item(0, { dueAt: "2026-03-11T00:00:00+00:00" }),
    item(cards.findIndex((c) => c.level === 2)),
    // Started but with no due date, and never saved.
    item(1, { dueAt: null }),
    { ...saved("2026-03-01"), savedAtLevel: 2 },
  ];
  expect(reviewWords(items, 1, cards, now)).toEqual([]);
  expect(reviewWords(items, 2, cards, now)).toHaveLength(2);
});

test("a word is waiting from the moment it falls due", () => {
  const items = [item(0, { dueAt: now.toISOString() })];
  expect(reviewWords(items, 1, cards, now)).toHaveLength(1);
});

test("a saved word that was studied waits by its date, not as new", () => {
  const items = [
    item(0, { savedAt: "2026-03-01", dueAt: "2026-03-11T00:00:00+00:00" }),
  ];
  expect(reviewWords(items, 1, cards, now)).toEqual([]);
});

test("a word neither studied nor saved does not wait", () => {
  const untouched = item(0, { startedAt: null, savedAt: null, dueAt: null });
  expect(reviewWords([untouched], 1, cards, now)).toEqual([]);
});

test("the words asked for lead, in their order", () => {
  const items = [item(0), item(1), item(2, { intervalDays: 9 })];
  const first = [items[2], items[1]].map((i) => (i as ReviewItem).itemKey);
  expect(keys(reviewWords(items, 1, cards, now, first))).toEqual([
    ...first,
    (items[0] as ReviewItem).itemKey,
  ]);
});

test("a saved word with no card is shown from what was kept", () => {
  const [word] = reviewWords([saved("2026-03-01")], 1, cards, now);
  expect(word).toMatchObject({
    card: undefined,
    word: "辣",
    meanings: ["spicy"],
  });
});

const session = (count: number) =>
  startSession(
    reviewWords(
      Array.from({ length: count }, (_, i) => item(i)),
      1,
      cards,
      now,
    ),
  );

const rate = (s: Session, rating: Rating) => answer(s, rating, now).session;

test("a session is 20 cards at most", () => {
  expect(session(25).queue).toHaveLength(20);
});

test("an answer names the state it rated, to the microsecond", () => {
  const start = session(2);
  const { session: next, update } = answer(start, "good", now);
  expect(update).toMatchObject({
    kind: "word",
    itemKey: start.queue[0]?.item.itemKey,
    level: 1,
    reps: 2,
    lastRating: "good",
    basedOn: "2026-03-05T08:00:00.123456+00:00",
  });
  expect(next.at).toBe(1);
  expect(next.rated).toMatchObject([{ rating: "good" }]);
});

test("a word never rated is based on no state", () => {
  const start = startSession(reviewWords([saved("2026-03-01")], 1, cards, now));
  expect(answer(start, "easy", now).update?.basedOn).toBeNull();
});

test("Again comes back after three cards, three times, and stores once", () => {
  let s = session(5);
  const [missed] = s.queue;
  const shown: number[] = [];
  const stored: unknown[] = [];
  while (s.at < s.queue.length) {
    const again = s.queue[s.at] === missed;
    if (again) {
      shown.push(s.at);
      expect(retryOf(s)).toBe(shown.length - 1);
      expect(buttonDays(s).easy).toBe(shown.length > 1 ? 1 : 13);
    }
    const { session: next, update } = answer(s, again ? "again" : "good", now);
    if (again) stored.push(update);
    s = next;
  }
  expect(shown).toEqual([0, 4, 6, 7]);
  expect(stored.filter(Boolean)).toHaveLength(1);
  expect(s.rated).toHaveLength(5);
});

test("a retry rated anything else is not shown again, nor stored", () => {
  const s = rate(session(1), "again");
  const { session: done, update } = answer(s, "easy", now);
  expect(update).toBeNull();
  expect(done.at).toBe(done.queue.length);
  expect(() => answer(done, "good", now)).toThrow(RangeError);
});

test("the waiting line parts overdue, due today and saved by the learner's day", () => {
  const noon = new Date("2026-03-10T12:00:00");
  const at = (i: number, dueAt: Date) =>
    item(i, { dueAt: dueAt.toISOString() });
  const items = [
    at(0, new Date("2026-03-09T23:00:00")),
    // Due earlier the same day is not overdue yet.
    at(1, new Date("2026-03-10T01:00:00")),
    at(2, new Date("2026-03-10T11:00:00")),
    saved("2026-03-01"),
  ];
  expect(waitingLine(reviewWords(items, 1, cards, noon), noon)).toBe(
    "1 overdue · 2 due today · 1 saved · ~1 min",
  );
});

test("the next review is the soonest of the learner's words", () => {
  const due = (i: number, day: number) =>
    item(i, { dueAt: `2026-03-${String(day)}T00:00:00+00:00` });
  const higher = cards.findIndex((c) => c.level === 2);
  const items = [due(0, 20), due(1, 15), due(higher, 12)];
  expect(nextDue(items, 1)).toBe("2026-03-15T00:00:00+00:00");
  expect(nextDue([], 1)).toBeNull();
});

// Three words a minute, and a session is 20 words however many wait.
test.each([
  [1, "~1 min"],
  [8, "~3 min"],
  [60, "~7 min"],
])("%i waiting words are %s", (count, said) => {
  const items = cards.slice(0, count).map((_, i) => item(i));
  expect(waitingLine(reviewWords(items, 2, cards, now), now)).toContain(said);
});

test("gap-fill brings the words with a gap to the front of what is left", () => {
  const words = reviewWords(
    [0, 1, 2, 3, 4, 5].map((at) => item(at, { intervalDays: at + 1 })),
    2,
    cards,
    now,
  );
  const [a, b, c, d, e, f] = words.map((word) => word.item.itemKey);
  const gaps = (session: Session, ...ids: (string | undefined)[]) =>
    keys([
      ...gapsFirst(session, (word) => ids.includes(word.item.itemKey)).queue,
    ]);

  const second = answer(startSession(words), "good", now).session;
  expect(gaps(second, c, e)).toEqual([a, c, e, b, d, f]);
  // Nothing rated comes back, with a gap or not.
  expect(gaps(second, a, f)).toEqual([a, f, b, c, d, e]);

  // "Again" on the first: it stays three cards on, gap or none.
  const again = answer(startSession(words), "again", now).session;
  expect(gaps(again, a, e)).toEqual([a, e, b, c, a, d, f]);
  expect(gaps(again, f)).toEqual([a, f, b, c, a, d, e]);
});
