// The word quiz's rules: docs/vocabulary.md 5.5 and 9.9 to 9.11, docs/srs.md.

import { expect, test, vi } from "vitest";
import lookalikes from "../../../../data/content/characters/groups.json";
import type { ReviewItem } from "../../data/functions";
import { drawWords, gameWords, ROUND } from "../../lib/games";
import { bubblePool, bubbleRound, readBubbles } from "../../lib/gamesBubbles";
import { pairBoards } from "../../lib/gamesPairs";
import { lookalikeChars } from "../../lib/gamesSounds";
import { NEW_STATE } from "../../lib/srs";
import {
  against,
  inTurn,
  NOW,
  rowsOfKinds,
  seeded,
  weighed,
  WORD_KINDS,
} from "../../lib/testing";
import { synonymGroups, wordsOfLevel, type Card } from "../../lib/words";
import { makeRound, wrongOptions } from "./quizRound";

const cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
const groups = await synonymGroups();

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

const card = (id: string) => cards.find((c) => c.id === id) as Card;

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
  const of = (id: string, level: number, pos: string): Card => ({
    ...(cards[0] as Card),
    id,
    word: id,
    gloss: id,
    meanings: [id],
    level: level as Card["level"],
    pos,
  });
  const word = of("answer", 2, "noun");
  const pick = (pool: Card[]) =>
    wrongOptions(word, pool, [], seeded(3))
      ?.map((c) => c.id)
      .sort();
  const nouns = ["a", "b", "c"].map((id) => of(id, 2, "noun / verb"));
  const verbs = ["d", "e", "f"].map((id) => of(id, 2, "verb"));
  const under = ["g", "h", "i"].map((id) => of(id, 1, "noun"));
  const above = of("z", 3, "noun");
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
const NONE: ReadonlySet<string> = new Set();
const NOTHING = { missed: NONE, right: NONE };
const ofLevel = (level: number) =>
  gameWords(cards, 3).filter((c) => c.level === level);
const asked = (
  level: number,
  items: ReviewItem[],
  random: () => number,
  device = NOTHING,
) =>
  makeRound(cards, level, items, groups, device, random).questions.map(
    (q) => q.word,
  );

test("any word of the level and below is asked, met or not", () => {
  const random = seeded(5);
  const words = asked(3, [], random);
  expect(new Set(words.map((w) => w.id)).size).toBe(ROUND);
  // Nothing above the level, whatever cards are given.
  for (let i = 0; i < 20; i++)
    expect(asked(1, [], random).every((w) => w.level === 1)).toBe(true);
  for (const { word, options } of makeRound(
    cards,
    3,
    [],
    groups,
    NOTHING,
    random,
  ).questions)
    expect(options).toContain(word);
});

test("a word of a level under the learner's is asked a quarter as often", () => {
  const lower = ofLevel(1);
  const kinds = new Map([
    ...ofLevel(2).map((c) => [c.id, "new"] as const),
    ...lower.map((c) => [c.id, "lower"] as const),
  ]);
  const share = against(1_000, kinds, (random) =>
    asked(2, [], random).map((w) => w.id),
  );
  // For each word of the kind, not for the kind.
  const each = (share("lower") * ofLevel(2).length) / lower.length;
  expect(each).toBeGreaterThan(0.18);
  expect(each).toBeLessThan(0.33);
});

test("the words of a round come by their weight", () => {
  const ids = ofLevel(1).map((c) => c.id);
  const kinds = inTurn(ids, WORD_KINDS);
  const items = rowsOfKinds(kinds).map((row) => item(card(row.itemKey), row));
  vi.setSystemTime(NOW);
  weighed(
    against(1_500, kinds, (random) => asked(1, items, random).map((w) => w.id)),
  );
  vi.useRealTimers();
}, 30_000);

test("with every word mastered, a round is still ten words, none twice", () => {
  const items = ofLevel(1).map((c) => item(c, { intervalDays: 21 }));
  const random = seeded(4);
  for (let i = 0; i < 20; i++)
    expect(new Set(asked(1, items, random).map((w) => w.id)).size).toBe(ROUND);
});

test("with nine words in ten mastered, one at most is asked", () => {
  const words = ofLevel(1);
  const mastered = words.filter((_, i) => i % 10 !== 0);
  const items = mastered.map((c) => item(c, { intervalDays: 21 }));
  const random = seeded(6);
  for (let i = 0; i < 100; i++) {
    const taken = asked(1, items, random);
    expect(taken).toHaveLength(ROUND);
    expect(taken.filter((w) => mastered.includes(w)).length).toBeLessThan(2);
  }
});

// docs/srs.md: a right answer in Bubbles that stored no day.
test("a word right in Bubbles today is asked a quarter as often", () => {
  const ids = ofLevel(1).map((c) => c.id);
  const kinds = inTurn(ids, ["new", "right today"]);
  const right = new Set(ids.filter((id) => kinds.get(id) === "right today"));
  const share = against(1_000, kinds, (random) =>
    asked(1, [], random, { missed: NONE, right }).map((w) => w.id),
  );
  expect(share("right today")).toBeGreaterThan(0.18);
  expect(share("right today")).toBeLessThan(0.33);
});

// The product owner, 1 January 2027: every game began with the same ten words.
test("with ten words started, each game takes most of its round from the rest", () => {
  const pool = gameWords(cards, 1);
  const started = pool.slice(0, 10);
  const items = started.map((c) => item(c));
  const met = new Set(started.map((c) => c.id));
  const alikeness = {
    chars: lookalikeChars(lookalikes.lookalikes),
    pitched: new Set<string>(),
  };
  const alikes = { synonyms: groups, chars: alikeness.chars };
  for (let seed = 1; seed <= 20; seed++) {
    const random = seeded(seed);
    const pairs = pairBoards(
      drawWords(pool, { level: 1, items, missed: NONE, random }),
      1,
      alikes,
      random,
    ).flatMap((board) => board.words.map((w) => w.id));
    const bubbles = bubbleRound(bubblePool(pool), {
      level: 1,
      memory: readBubbles(null),
      items,
      missed: NONE,
      alikeness,
      random,
    }).map(({ target }) => target.id);
    const quiz = asked(1, items, random).map((w) => w.id);
    const rounds = [pairs, bubbles, quiz];
    for (const round of rounds) {
      expect(round).toHaveLength(ROUND);
      expect(round.filter((id) => !met.has(id)).length).toBeGreaterThan(6);
    }
    expect(new Set(rounds.map((r) => [...r].sort().join())).size).toBe(3);
  }
});

// docs/vocabulary.md 9.10: such a word is skipped.
test("a word without three wrong options is skipped and counted", () => {
  const few = cards.slice(0, 3);
  const round = makeRound(few, 3, [], [], NOTHING, seeded(2));
  expect(round.questions).toEqual([]);
  expect(round.skipped).toHaveLength(3);
});

// docs/vocabulary.md 5.5: a round draws from all the words.
test("another round asks other words", () => {
  const ids = (seed: number) =>
    asked(1, [], seeded(seed))
      .map((w) => w.id)
      .sort();
  expect(ids(1)).not.toEqual(ids(2));
});

// docs/vocabulary.md 5.5: the right answer is in no fixed place.
test("the right answer moves among the four places", () => {
  const round = makeRound(cards, 1, [], groups, NOTHING, seeded(9));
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
