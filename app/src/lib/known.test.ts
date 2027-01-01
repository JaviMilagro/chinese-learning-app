// "Words I know" and what the device keeps of the words (docs/vocabulary.md).

import { expect, test } from "vitest";
import { missedOn, NO_MEMORY, SCREEN, withMissed, wordsToAsk } from "./known";
import { wordsOfLevel } from "./words";

test("today's missed new words are remembered for that day alone", () => {
  const one = withMissed(NO_MEMORY, "a", "2026-03-01");
  const two = withMissed(withMissed(one, "b", "2026-03-01"), "a", "2026-03-01");
  expect(two.missed).toEqual({ date: "2026-03-01", ids: ["b", "a"] });
  expect(missedOn(two, "a", "2026-03-01")).toBe(true);
  expect(missedOn(two, "c", "2026-03-01")).toBe(false);
  expect(missedOn(two, "a", "2026-03-02")).toBe(false);
  expect(missedOn(NO_MEMORY, "a", "2026-03-01")).toBe(false);
  expect(withMissed(two, "c", "2026-03-02").missed).toEqual({
    date: "2026-03-02",
    ids: ["c"],
  });
});

test("the words still to ask, in curriculum order", async () => {
  const cards = [...(await wordsOfLevel(1)), ...(await wordsOfLevel(2))];
  const two = cards
    .filter((c) => c.level === 2)
    .sort((a, b) => a.rank - b.rank);
  const [started, saved, asked, known, unknown, ...rest] = two.map((c) => c.id);
  const items = [
    { itemKey: String(started), startedAt: "2026-03-01T00:00:00Z" },
    // Saved and never studied: not started.
    { itemKey: String(saved), startedAt: null },
  ];
  const memory = {
    ...NO_MEMORY,
    asked: [String(asked)],
    pending: {
      level: 2,
      at: "2026-03-01T00:00:00.000Z",
      known: [{ id: String(known), rank: 4 }],
      unknown: [String(unknown)],
    },
  };
  // docs/vocabulary.md: a screen is the first ten of them.
  expect(SCREEN).toBe(10);
  expect(wordsToAsk(cards, 2, items, memory).map((c) => c.id)).toEqual([
    saved,
    ...rest,
  ]);
});

// docs/srs.md, Words mastered by playing: a later sense is not asked as a word.
test("a later sense is not a word to ask", async () => {
  const [first] = await wordsOfLevel(2);
  const card = first as NonNullable<typeof first>;
  const sense = { ...card, id: `${card.word}x|x@2`, sense: 2 as const };
  expect(wordsToAsk([sense], card.level, [], NO_MEMORY)).toEqual([]);
});
