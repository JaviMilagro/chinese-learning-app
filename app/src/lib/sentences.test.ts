import { expect, test } from "vitest";
import schema from "../../../shared/schemas/sentences.schema.json";
import hsk1 from "../../e2e/games/sentences/hsk1.json";
import hsk2 from "../../e2e/games/sentences/hsk2.json";
import hsk3 from "../../e2e/games/sentences/hsk3.json";
import {
  blocksOf,
  buildDone,
  buildLine,
  built,
  dealt,
  isRight,
  isSpoken,
  lineOf,
  mostRows,
  NEW_BUILD,
  otherOrder,
  readBuild,
  sentenceRound,
  stampOf,
  stepOf,
  whyLines,
  withBuild,
} from "./sentences";
import type { GameSentence as Sentence } from "./content-types";

const tile = (
  hanzi: string,
  clause = 0,
  role: Sentence["tiles"][number]["role"] = "Who",
) => ({
  hanzi,
  pinyin: hanzi,
  role,
  clause,
});
const sentence = (id: string, over: Partial<Sentence> = {}): Sentence => ({
  id,
  level: 1,
  step: 1,
  wordId: null,
  english: id,
  tiles: [tile("甲"), tile("乙", 0, "Does"), tile("丙")],
  orders: [[0, 1, 2]],
  spoken: [],
  clauses: [{ label: null, ruleId: "a" }],
  audio: null,
  ...over,
});

const some = (step: number, n: number, level: Sentence["level"] = 1) =>
  Array.from({ length: n }, (_, i) =>
    sentence(`${String(level)}-${String(step)}-${String(i)}`, { step, level }),
  );

test("a round takes the sentences of the learner's step", () => {
  const round = sentenceRound([...some(1, 12), ...some(2, 12)], {
    level: 1,
    memory: NEW_BUILD,
    started: new Set(),
  });
  expect(round).toHaveLength(10);
  expect(round.every((s) => s.step === 1)).toBe(true);
});

test("the nearest steps fill a short one, the shorter first", () => {
  const round = sentenceRound(
    [...some(2, 4, 2), ...some(3, 9, 2), ...some(1, 5, 2), ...some(2, 5, 3)],
    { level: 2, memory: NEW_BUILD, started: new Set() },
  );
  expect(round.map((s) => s.step).sort()).toEqual([
    1, 1, 1, 1, 1, 2, 2, 2, 2, 3,
  ]);
  expect(round.every((s) => s.level === 2)).toBe(true);
});

test("among those not seen, the words under way come first", () => {
  const list = some(1, 11).map((s, i) => ({ ...s, wordId: `w${String(i)}` }));
  const round = sentenceRound(list, {
    level: 1,
    memory: built(NEW_BUILD, "1-1-0", false, 1),
    started: new Set(["w10"]),
  });
  expect(round.map((s) => s.id)).toContain("1-1-10");
  expect(round.map((s) => s.id)).not.toContain("1-1-0");
});

test("the tiles are not offered in a right order, if another is found", () => {
  const s = sentence("s");
  expect(isRight(s, dealt(s))).toBe(false);
  // Every order right: what was drawn last is offered.
  const any = sentence("any", {
    tiles: [tile("甲"), tile("甲"), tile("甲")],
  });
  expect(dealt(any, () => 0)).toHaveLength(3);
});

test("orders compare the tiles' text", () => {
  const s = sentence("s", { tiles: [tile("甲"), tile("乙"), tile("甲")] });
  expect(isRight(s, [2, 1, 0])).toBe(true);
  expect(isRight(s, [1, 0, 2])).toBe(false);
  expect(lineOf(s, [1, 0, 2])).toBe("乙甲甲");
});

const two = sentence("two", {
  tiles: [tile("甲", 0), tile("乙", 0), tile("丙", 1)],
  orders: [
    [0, 1, 2],
    [2, 0, 1],
  ],
  clauses: [
    { label: "Because", ruleId: "a" },
    { label: "So", ruleId: "b" },
  ],
});
const rules = [
  { id: "a", line: "First." },
  { id: "b", line: "Second." },
];

test("the blocks and their lines follow the order shown", () => {
  expect(blocksOf(two, [2, 0, 1]).map((b) => b.label)).toEqual([
    "So",
    "Because",
  ]);
  expect(whyLines(two, [2, 0, 1], rules)).toEqual(["Second.", "First."]);
  expect(whyLines(two, [0, 1, 2], rules.slice(0, 1))).toEqual(["First."]);
  const odd = sentence("odd", { clauses: [] });
  expect(blocksOf(odd, [0])[0]?.label).toBeNull();
  expect(whyLines(odd, [0], rules)).toEqual([]);
});

test("under a right answer, the other order", () => {
  expect(otherOrder(two, [0, 1, 2])).toBe("Also right: 丙甲乙");
  expect(otherOrder(two, [2, 0, 1])).toBe("Also right: 甲乙丙");
  expect(otherOrder({ ...two, audio: "a.mp4" }, [2, 0, 1])).toBe(
    "Recorded as: 甲乙丙",
  );
  expect(otherOrder(sentence("one"), [0, 1, 2])).toBeUndefined();
  expect(otherOrder(sentence("none", { orders: [] }), [0])).toBeUndefined();
});

test("a stamp says the card's word, or else the verb", () => {
  const words = new Map([["w", "茶"]]);
  expect(stampOf(sentence("s", { wordId: "w" }), words)).toBe("茶");
  expect(stampOf(sentence("s", { wordId: "gone" }), words)).toBe("乙");
  expect(stampOf(sentence("s", { tiles: [tile("甲")] }), words)).toBe("甲");
});

test("what is kept: each level's step, and what was seen", () => {
  const seen = built(NEW_BUILD, "s", true, 5);
  expect(seen.seen.s).toEqual({ at: 5, missed: true });
  const once = buildDone(seen, 2, 10, 10);
  const up = buildDone(once, 2, 8, 10);
  expect(stepOf(once, 2)).toBe(2);
  expect(stepOf(up, 2)).toBe(3);
  expect(stepOf(up, 1)).toBe(1);
});

test("this game's part is kept beside the others'", () => {
  expect(readBuild(null)).toBe(NEW_BUILD);
  expect(readBuild({ tones: {} })).toBe(NEW_BUILD);
  const kept = withBuild((m) => built(m, "s", false, 1))({ tones: "as is" });
  expect(kept).toHaveProperty("tones", "as is");
  expect(readBuild(kept).seen).toHaveProperty("s");
});

test("the end names what comes", () => {
  expect(buildLine(1, 2)).toBe("Next round: longer sentences");
  expect(buildLine(2, 1)).toBe("Next round: shorter sentences");
  expect(buildLine(2, 2)).toBe("Next round: new sentences");
});

test("a spoken order is neither right nor a miss, and never offered", () => {
  const said = sentence("s", {
    orders: [[0, 1, 2]],
    spoken: [
      [2, 0, 1],
      [0, 1, 2],
    ],
  });
  expect(isSpoken(said, [2, 0, 1])).toBe(true);
  expect(isRight(said, [2, 0, 1])).toBe(false);
  // One in both lists is right.
  expect(isSpoken(said, [0, 1, 2])).toBe(false);
  expect(isSpoken(said, [1, 0, 2])).toBe(false);
  expect(isSpoken(sentence("t"), [2, 0, 1])).toBe(false);
  expect(otherOrder(said, [0, 1, 2])).toBeUndefined();
});

test("the tiles are not offered in a spoken order", () => {
  const said = sentence("s", { spoken: [[2, 0, 1]] });
  let n = 0;
  // Draws that give each order in turn.
  const random = () => ((n += 1) * 0.37) % 1;
  for (let i = 0; i < 30; i++) {
    const order = dealt(said, random);
    expect(isRight(said, order) || isSpoken(said, order)).toBe(false);
  }
});

test("a round keeps to the step, not to the shorter ones below it", () => {
  const pool = [...some(1, 12), ...some(2, 12, 2), ...some(3, 12, 2)];
  const round = sentenceRound(pool, {
    level: 2,
    memory: { levels: { 2: { step: 3, good: 0 } }, seen: {} },
    started: new Set(),
  });
  expect(round.map((s) => s.step)).toEqual(Array(10).fill(3));
});

test("of the unseen sentences, those with a started word come first", () => {
  const pool = Array.from({ length: 30 }, (_, i) =>
    sentence(String(i), { wordId: `w${String(i)}` }),
  );
  const started = new Set(pool.slice(20).map((s) => s.wordId ?? ""));
  let n = 0;
  const round = sentenceRound(pool, {
    level: 1,
    memory: NEW_BUILD,
    started,
    random: () => ((n += 1) * 0.37) % 1,
  });
  expect(round.map((s) => s.wordId).sort()).toEqual([...started].sort());
});

test("a rule of both clauses is said once", () => {
  const two = sentence("s", {
    tiles: [tile("甲"), tile("乙"), tile("丙", 1)],
    clauses: [
      { label: "Although", ruleId: "a" },
      { label: "But", ruleId: "a" },
    ],
  });
  expect(whyLines(two, [0, 1, 2], [{ id: "a", line: "Why." }])).toEqual([
    "Why.",
  ]);
});

test("an answer is kept beside those seen before", () => {
  const one = built(NEW_BUILD, "a", true, 1);
  expect(built(one, "b", false, 2).seen).toEqual({
    a: { at: 1, missed: true },
    b: { at: 2, missed: false },
  });
});

// No validator of the schema's draft is here: its fields and roles are compared.
test("the made-up sentences have the fields and roles of the schema", () => {
  const shape = schema.$defs.gameSentence;
  const tiles = shape.properties.tiles.items;
  for (const made of [...hsk1, ...hsk2, ...hsk3]) {
    expect(Object.keys(made).sort()).toEqual([...shape.required].sort());
    for (const part of made.tiles) {
      expect(Object.keys(part).sort()).toEqual([...tiles.required].sort());
      expect(tiles.properties.role.enum).toContain(part.role);
    }
  }
});

const shipped = Object.values(
  import.meta.glob<Sentence[]>(
    [
      "../../../data/content/games/sentences/hsk*.json",
      "../../e2e/games/sentences/hsk*.json",
    ],
    { import: "default", eager: true },
  ),
).flat();

test("whatever order is shown, the blocks spell it", () => {
  expect(shipped.length).toBeGreaterThan(100);
  for (const s of shipped)
    for (const order of [...s.orders, ...s.spoken]) {
      const said = blocksOf(s, order).flatMap((block) => block.tiles);
      expect(said, s.id).toEqual(order.map((i) => s.tiles[i]));
    }
});

test("clauses that mix make one block without a name, and keep both lines", () => {
  const mixed = sentence("mixed", {
    tiles: [tile("今天", 1), tile("路上", 0), tile("所以", 1)],
    clauses: [
      { label: "Why", ruleId: "a" },
      { label: "So", ruleId: "b" },
    ],
  });
  expect(blocksOf(mixed, [0, 1, 2])).toEqual([
    { clause: 1, label: null, tiles: mixed.tiles },
  ]);
  expect(blocksOf(mixed, [1, 0, 2]).map((b) => b.label)).toEqual(["Why", "So"]);
  expect(whyLines(mixed, [0, 1, 2], rules)).toEqual(["Second.", "First."]);
});

test("the most rows tiles can wrap to, in any order", () => {
  expect(mostRows([], 100, 9)).toBe(1);
  expect(mostRows([40, 40], 100, 9)).toBe(1);
  // Only with a wide one between the narrow ones does it take three.
  expect(mostRows([30, 30, 80], 100, 9)).toBe(3);
  expect(mostRows([200, 200], 100, 9)).toBe(2);
});
