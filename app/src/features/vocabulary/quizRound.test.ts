// The word quiz's rules: docs/vocabulary.md 5.5 and 9.9 to 9.11, docs/srs.md.

import { expect, test } from "vitest";
import type { ReviewItem } from "../../data/functions";
import { localDate, NEW_STATE } from "../../lib/srs";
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

// docs/vocabulary.md 5.5 and 9.10: distractors.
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

// docs/vocabulary.md 9.10: the no-synonym rule is never relaxed.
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

// docs/vocabulary.md 5.5: never a near-synonym.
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

// docs/vocabulary.md 9.10: what is relaxed first.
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

// docs/vocabulary.md 5.5: the word pool.
test("only met words are asked, mostly the learner's level", () => {
  const at = (level: number) => cards.filter((c) => c.level === level);
  const met = [1, 2, 3].flatMap((level) => at(level).slice(0, 30));
  const unstarted = item(at(3)[40] as Card, { startedAt: null });
  const items = [...met.map((c) => item(c)), unstarted];
  expect(metWords(cards, 3, items)).toHaveLength(90);
  // Nothing above the level asked about, whatever cards are given.
  expect(metWords(cards, 1, items)).toHaveLength(30);
  const { questions } = makeRound(cards, 3, items, groups, seeded(5));
  const asked = questions.map((q) => q.word.level);
  expect(asked).toHaveLength(ROUND);
  expect([1, 2, 3].map((l) => asked.filter((a) => a === l).length)).toEqual([
    2, 2, 6,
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

// docs/srs.md, Which words a round takes: with no history of its own, the quiz
// tells "longest ago" by the rows.
test("among mastered words, those answered or reviewed longest ago are asked", () => {
  const met = cards.filter((c) => c.level === 1).slice(0, 30);
  const items = met.map((card, i) =>
    item(card, {
      intervalDays: 21,
      ...(i % 2
        ? { lastReviewedAt: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() }
        : {
            rightDates: [
              new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
            ],
          }),
    }),
  );
  const { questions } = makeRound(cards, 1, items, groups, seeded(5));
  expect(questions.map((q) => q.word.id).sort()).toEqual(
    met
      .slice(0, ROUND)
      .map((c) => c.id)
      .sort(),
  );
});

// docs/vocabulary.md 5.5 and 9.9: a short round.
test("lower levels make up a round the learner's own cannot", () => {
  const two = cards.filter((c) => c.level === 2).slice(0, 1);
  const one = cards.filter((c) => c.level === 1).slice(0, 8);
  const items = [...two, ...one].map((c) => item(c));
  expect(makeRound(cards, 2, items, groups, seeded(2)).questions).toHaveLength(
    9,
  );
});

// docs/vocabulary.md 9.10: such a word is skipped.
test("a word without three wrong options is skipped and counted", () => {
  const few = cards.slice(0, 3);
  const items = few.map((c) => item(c));
  const round = makeRound(few, 3, items, [], seeded(2));
  expect(round.questions).toEqual([]);
  expect(round.skipped).toHaveLength(3);
});

// docs/vocabulary.md 5.5: the lower levels make up what the learner's cannot.
test("with nothing met at the level, the lower ones are taken in turn", () => {
  const at = (level: number) => cards.filter((c) => c.level === level);
  const items = [...at(1), ...at(2)].map((c) => item(c));
  const { questions } = makeRound(cards, 3, items, groups, seeded(4));
  const asked = (level: number) =>
    questions.filter((q) => q.word.level === level).length;
  expect([asked(1), asked(2)].sort((a, b) => a - b)).toEqual([5, 5]);
});

// docs/vocabulary.md 5.5: a round draws from all the met words.
test("another round asks other words", () => {
  const items = cards.slice(0, 40).map((c) => item(c));
  const asked = (seed: number) =>
    makeRound(cards, 1, items, groups, seeded(seed))
      .questions.map((q) => q.word.id)
      .sort();
  expect(asked(1)).not.toEqual(asked(2));
});

// docs/vocabulary.md 5.5: the right answer is in no fixed place.
test("the right answer moves among the four places", () => {
  const items = cards.slice(0, 15).map((c) => item(c));
  const round = makeRound(cards, 1, items, groups, seeded(9));
  const places = round.questions.map((q) => q.options.indexOf(q.word));
  expect(new Set(places).size).toBe(4);
});

// docs/vocabulary.md 9.9 to 9.11, on pools made by hand: each card is its own
// word and meaning unless said otherwise.
const made = (id: string, more: Partial<Card> = {}): Card => ({
  ...(cards[0] as Card),
  id,
  word: id,
  gloss: id,
  meanings: [id],
  level: 3,
  pos: "noun",
  ...more,
});

test.each<[string, Card[]]>([
  [
    "two options of one gloss",
    [made("a"), made("b"), made("c", { gloss: "b" })],
  ],
  [
    "a gloss that differs in case and space only",
    [made("a"), made("b"), made("c", { gloss: " B " })],
  ],
  [
    "two options of the same characters",
    [made("a"), made("b"), made("c", { word: "b" })],
  ],
  [
    "the characters of the answer",
    [made("a"), made("b"), made("c", { word: "answer" })],
  ],
])("never offered: %s", (_, pool) => {
  expect(wrongOptions(made("answer"), pool, [], seeded(1))).toBeNull();
});

test("the nearest lower level comes first", () => {
  const at = (level: Card["level"], ids: string[]) =>
    ids.map((id) => made(id, { level }));
  const pool = [...at(1, ["a", "b", "c"]), ...at(2, ["d", "e", "f"])];
  const picked = wrongOptions(made("answer"), pool, [], seeded(1));
  expect(picked?.map((c) => c.id).sort()).toEqual(["d", "e", "f"]);
});

// docs/srs.md, Right days: a miss makes a word due now and takes its days.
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
      rightDates: [],
      missedDate: localDate(now),
      basedOn: reviewed.lastReviewedAt,
    }),
    // One already due keeps its date, and the miss is stored all the same.
    expect.objectContaining({
      itemKey: due.id,
      dueAt: "2026-03-02T00:00:00+00:00",
      missedDate: localDate(now),
    }),
  ]);
});
