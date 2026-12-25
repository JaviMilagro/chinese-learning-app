import { expect, test } from "vitest";
import type { ReviewItem } from "../../data/functions";
import { NEW_STATE } from "../../lib/srs";
import { synonymGroups, wordsOfLevel, type Card } from "../../lib/words";
import {
  makeRound,
  metWords,
  pulledForward,
  ROUND,
  wrongOptions,
} from "./quizRound";

const cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
const groups = await synonymGroups();

// The same "random" numbers every run.
function seeded(seed: number) {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

const item = (card: Card, more: Partial<ReviewItem> = {}): ReviewItem => ({
  ...NEW_STATE,
  kind: "word",
  itemKey: card.id,
  level: card.level,
  source: "level",
  savedAt: null,
  savedAtLevel: null,
  snapshot: null,
  startedAt: "2026-03-01T00:00:00+00:00",
  dueAt: "2026-04-01T00:00:00+00:00",
  ...more,
});

const synonymsOf = (id: string) =>
  new Set(groups.filter((group) => group.includes(id)).flat());

test("every word of HSK 1 to 3 gets four options, one right, no synonym", () => {
  const skipped: string[] = [];
  const wrong: string[] = [];
  const random = seeded(7);
  for (const word of cards)
    // Several draws: the options are picked at random.
    for (let draw = 0; draw < 5; draw++) {
      const others = wrongOptions(word, cards, groups, random);
      if (!others) {
        skipped.push(word.id);
        break;
      }
      const options = [word, ...others];
      const synonyms = synonymsOf(word.id);
      if (
        new Set(options.map((c) => c.word)).size !== 4 ||
        new Set(options.map((c) => c.gloss.toLowerCase())).size !== 4 ||
        others.some((c) => synonyms.has(c.id) || c.level > word.level)
      )
        wrong.push(word.id);
    }
  expect(wrong).toEqual([]);
  // How many words had to be skipped: none.
  expect(skipped).toEqual([]);
});

test("the synonyms of every group a word is in are left out", () => {
  const word = cards.find(
    (c) => groups.filter((g) => g.includes(c.id)).length > 1,
  );
  if (!word) throw new Error("no word is in two groups");
  const synonyms = synonymsOf(word.id);
  // Only its synonyms and three others to choose from.
  const others = cards
    .filter((c) => c.level === word.level && !synonyms.has(c.id))
    .slice(0, 3);
  const pool = [...cards.filter((c) => synonyms.has(c.id)), ...others];
  const picked = wrongOptions(word, pool, groups, seeded(1));
  expect(picked?.map((c) => c.id).sort()).toEqual(
    others.map((c) => c.id).sort(),
  );
});

// Pairs that no rule of synonyms had: the card of one also says the other.
test.each([
  ["这|zhè", "这些|zhèxiē"],
  ["那|nà", "那些|nàxiē"],
  ["认为|rènwéi", "相信|xiāngxìn"],
  ["接|jiē", "回答|huídá"],
  ["养|yǎng", "提高|tígāo"],
  ["上|shàng", "去|qù"],
  ["事|shì", "东西|dōngxi"],
  ["衬衫|chènshān", "上衣|shàngyī"],
  ["也|yě", "太|tài"],
])("%s and %s are never offered for each other", (a, b) => {
  const card = (id: string) => cards.find((c) => c.id === id) as Card;
  for (const [word, other] of [
    [card(a), card(b)],
    [card(b), card(a)],
  ] as const) {
    // With two others there, only the pair could make a third.
    const two = cards
      .filter((c) => c.level === 1 && c.pos === "noun")
      .slice(20, 22);
    const pool = [...two, other].map((c) => ({ ...c, level: word.level }));
    expect(wrongOptions(word, pool, groups, seeded(1))).toBeNull();
  }
});

test("the part of speech gives way before the level does", () => {
  const card = (id: string, level: number, pos: string): Card => ({
    ...(cards[0] as Card),
    id,
    word: id,
    gloss: id,
    meanings: [id],
    level: level as Card["level"],
    pos,
  });
  const word = card("answer", 2, "noun");
  const pick = (pool: Card[]) =>
    wrongOptions(word, pool, [], seeded(3))
      ?.map((c) => c.id)
      .sort();
  const nouns = ["a", "b", "c"].map((id) => card(id, 2, "noun / verb"));
  const verbs = ["d", "e", "f"].map((id) => card(id, 2, "verb"));
  const under = ["g", "h", "i"].map((id) => card(id, 1, "noun"));
  const above = card("z", 3, "noun");
  expect(pick([...nouns, ...verbs, ...under])).toEqual(["a", "b", "c"]);
  expect(pick([nouns[0] as Card, ...verbs.slice(1), ...under])).toEqual([
    "a",
    "e",
    "f",
  ]);
  expect(pick([...under, above])).toEqual(["g", "h", "i"]);
  expect(pick([...under.slice(1), above])).toBeUndefined();
});

test("only met words are asked, mostly the learner's level", () => {
  const at = (level: number) => cards.filter((c) => c.level === level);
  const met = [1, 2, 3].flatMap((level) => at(level).slice(0, 30));
  const unstarted = item(at(3)[40] as Card, { startedAt: null });
  const items = [...met.map((c) => item(c)), unstarted];
  expect(metWords(cards, 3, items)).toHaveLength(90);
  const { questions } = makeRound(cards, 3, items, groups, seeded(5));
  const asked = questions.map((q) => q.word.level);
  expect(asked).toHaveLength(ROUND);
  expect([1, 2, 3].map((l) => asked.filter((a) => a === l).length)).toEqual([
    2, 2, 11,
  ]);
  expect(new Set(questions.map((q) => q.word.id)).size).toBe(ROUND);
  for (const { word, options } of questions) expect(options).toContain(word);
  // At HSK 1, nothing above it.
  expect(
    makeRound(cards, 1, items, groups, seeded(5)).questions.every(
      (q) => q.word.level === 1,
    ),
  ).toBe(true);
});

test("lower levels make up a round the learner's own cannot", () => {
  const two = cards.filter((c) => c.level === 2).slice(0, 1);
  const one = cards.filter((c) => c.level === 1).slice(0, 8);
  const items = [...two, ...one].map((c) => item(c));
  expect(makeRound(cards, 2, items, groups).questions).toHaveLength(9);
});

test("a word without three wrong options is skipped and counted", () => {
  const few = cards.slice(0, 3);
  const round = makeRound(
    few,
    3,
    few.map((c) => item(c)),
    [],
  );
  expect(round.questions).toEqual([]);
  expect(round.skipped).toHaveLength(3);
});

test("a missed word is due now, and its history stays", () => {
  const [late, due, unmet, right] = cards as [Card, Card, Card, Card];
  const now = new Date("2026-03-10T00:00:00Z");
  const reviewed = { reps: 3, lastReviewedAt: "2026-03-01T00:00:00.123456Z" };
  const items = [
    item(late, reviewed),
    item(due, { dueAt: "2026-03-02T00:00:00+00:00" }),
    item(unmet, { startedAt: null, dueAt: null }),
    item(right),
  ];
  const updates = pulledForward([late, due, unmet], items, now);
  expect(updates).toEqual([
    expect.objectContaining({
      ...reviewed,
      kind: "word",
      itemKey: late.id,
      dueAt: now.toISOString(),
      basedOn: reviewed.lastReviewedAt,
    }),
  ]);
});
