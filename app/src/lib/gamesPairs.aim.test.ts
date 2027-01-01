// docs/vocabulary.md 5.7, Pairs: no few words come back round after round, and
// the steps stay apart.

import { expect, test } from "vitest";
import groups from "../../../data/content/characters/groups.json";
import { drawWords, gameWords } from "./games";
import { pairBoards, type Alikes } from "./gamesPairs";
import { lookAlike, lookalikeChars } from "./gamesSounds";
import { rowsOfKinds, seeded } from "./testing";
import { synonymGroups, wordsOfLevel } from "./words";

const ROUNDS = 2_500;

// Over many rounds at a level: how often the most seen word of each weight came
// against the average of its weight, and the alike couples of a board. With
// `most`, nine words of ten are mastered, and the mastered are not counted.
async function rounds(level: number, step: number, most = false) {
  const cards = (await Promise.all([1, 2].map(wordsOfLevel))).flat();
  const words = gameWords(cards, level);
  const chars = lookalikeChars(groups.lookalikes);
  const alikes: Alikes = { synonyms: await synonymGroups(), chars };
  const mastered = new Set(
    words.filter((_, i) => most && i % 10 !== 0).map((w) => w.id),
  );
  const items = rowsOfKinds(
    new Map([...mastered].map((id) => [id, "mastered"])),
  );
  const random = seeded(1);
  const came = new Map<string, number>();
  let couples = 0;
  for (let round = 0; round < ROUNDS; round++) {
    const order = drawWords(words, {
      level,
      items,
      missed: new Set(),
      random,
    });
    for (const board of pairBoards(order, step, alikes, random, mastered))
      board.words.forEach((a, i) => {
        came.set(a.id, (came.get(a.id) ?? 0) + 1);
        couples += board.words
          .slice(i + 1)
          .filter(
            (b) =>
              lookAlike(a, b, chars) ||
              Array.from(a.word).some((char) => b.word.includes(char)),
          ).length;
      });
  }
  const worst = [1, 2]
    .map((own) =>
      words
        .filter((w) => w.level === own && !mastered.has(w.id))
        .map((w) => came.get(w.id) ?? 0),
    )
    .filter((counts) => counts.length > 0)
    .map(
      (counts) =>
        (Math.max(...counts) * counts.length) /
        counts.reduce((sum, n) => sum + n, 0),
    );
  return { worst: Math.max(...worst), couples: couples / (ROUNDS * 2) };
}

test.each([1, 2])(
  "up to HSK %i, no word comes much more often than its weight says",
  async (level) => {
    const two = await rounds(level, 2);
    const three = await rounds(level, 3);
    expect(two.worst).toBeLessThan(2.5);
    expect(three.worst).toBeLessThan(2.7);
    // Step 2 has its couple and step 3 clearly more.
    expect(two.couples).toBeGreaterThan(0.8);
    expect(three.couples).toBeGreaterThan(two.couples * 1.15);
    for (const step of [2, 3])
      expect((await rounds(level, step, true)).worst).toBeLessThan(2.2);
  },
  120_000,
);
