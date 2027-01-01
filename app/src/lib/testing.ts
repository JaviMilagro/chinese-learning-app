import { expect } from "vitest";
import { NEW_STATE } from "./srs";

// For the tests of the weighted draw: numbers that are the same every run, and
// how often each item is drawn.

// mulberry32: even from a small seed, its first numbers are spread.
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How often each key came up in `runs` draws.
function tally(
  runs: number,
  draw: (random: () => number) => readonly string[],
  keyOf: (id: string) => string,
) {
  const random = seeded(1);
  const taken = new Map<string, number>();
  for (let run = 0; run < runs; run++)
    for (const id of draw(random)) {
      const key = keyOf(id);
      taken.set(key, (taken.get(key) ?? 0) + 1);
    }
  return taken;
}

// Of `runs` draws, the share that took each id.
export function rates(
  runs: number,
  draw: (random: () => number) => readonly string[],
) {
  const taken = tally(runs, draw, (id) => id);
  return (id: string) => (taken.get(id) ?? 0) / runs;
}

// How many times the words of a kind were drawn for each time those of the
// kind "new" were. With as many of each kind, and a round that is small beside
// the pool, it is about the kind's weight.
export function against(
  runs: number,
  kinds: ReadonlyMap<string, string>,
  draw: (random: () => number) => readonly string[],
) {
  const taken = tally(runs, draw, (id) => kinds.get(id) ?? "?");
  return (kind: string) => (taken.get(kind) ?? 0) / (taken.get("new") ?? 1);
}

// Each id given the next of the kinds in turn.
export const inTurn = (ids: readonly string[], kinds: readonly string[]) =>
  new Map(ids.map((id, i) => [id, kinds[i % kinds.length] as string]));

// The rows that make each word of these kinds what its kind says, for a learner
// playing on 10 March 2026.
export const rowsOfKinds = (kinds: ReadonlyMap<string, string>) =>
  [...kinds].flatMap(([itemKey, kind]) => {
    if (kind === "new") return [];
    const row = {
      ...NEW_STATE,
      itemKey,
      startedAt: "2026-03-01T00:00:00.000Z",
      dueAt: "2026-04-01T00:00:00.000Z",
    };
    if (kind === "mastered") return [{ ...row, intervalDays: 21 }];
    if (kind === "missed") return [{ ...row, missedDate: "2026-03-09" }];
    const day = kind === "right today" ? "2026-03-10" : "2026-03-09";
    return [{ ...row, rightDates: [day] }];
  });

export const WORD_KINDS = [
  "new",
  "missed",
  "under way",
  "right today",
  "mastered",
] as const;
export const NOW = new Date(2026, 2, 10, 12);

const OF_WORDS = {
  missed: 3,
  "under way": 1,
  "right today": 0.25,
  mastered: 0.05,
};

// Each kind comes as often as its weight says, within a wide margin.
export function weighed(
  share: (kind: string) => number,
  weights: Readonly<Record<string, number>> = OF_WORDS,
) {
  for (const [kind, weight] of Object.entries(weights)) {
    expect(share(kind) / weight, kind).toBeGreaterThan(0.7);
    expect(share(kind) / weight, kind).toBeLessThan(1.4);
  }
}
