// docs/vocabulary.md 5.1: the daily new words.

import { expect, test } from "vitest";
import type { ReviewItem } from "../../data/functions";
import { NEW_STATE } from "../../lib/srs";
import { dailyWords } from "./daily";

const now = new Date(2026, 2, 10, 12);
const started = (itemKey: string, intervalDays: number): ReviewItem => ({
  ...NEW_STATE,
  kind: "word",
  itemKey,
  level: 1,
  source: "level",
  savedAt: null,
  savedAtLevel: null,
  snapshot: null,
  startedAt: now.toISOString(),
  intervalDays,
});

test("a word met today counts, one mastered does not", () => {
  const items = [started("met", 0), started("known", 30)];
  expect(dailyWords([], 1, items, now).done).toBe(1);
});
