// The word quiz: which words it asks, what it offers beside the answer, and
// what a missed word does to the schedule (docs/vocabulary.md 5.5 and 9.9 to
// 9.11, docs/srs.md, Vocabulary Word quiz).

import type { ReviewItem, ReviewUpdate } from "../../data/functions";
import { pullForward } from "../../lib/srs";
import type { Card } from "../../lib/words";

export const ROUND = 15;
// Fewer met words than this and there is no quiz.
export const FEWEST = 4;
const WRONG = 3;
// Questions from each level under the learner's, when it has them.
const LOWER = 2;

export interface Question {
  word: Card;
  // Four, the word among them.
  options: readonly Card[];
}

function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

// The words the learner has already met, at their level or below.
export function metWords(
  cards: readonly Card[],
  level: number,
  items: readonly ReviewItem[],
) {
  const met = new Set(
    items.filter((item) => item.startedAt !== null).map((i) => i.itemKey),
  );
  return cards.filter((card) => card.level <= level && met.has(card.id));
}

const parts = (card: Card) => card.pos.split(" / ");
const gloss = (card: Card) => card.gloss.trim().toLowerCase();

const singular = (word: string) =>
  word
    .replace(/ies$/, "y")
    .replace(/(ch|sh|ss|x)es$/, "$1")
    .replace(/([^s])s$/, "$1");

// What a card can be answered with: its gloss and each of its meanings, split
// at commas and semicolons, without what is in brackets, "to", "a" or "the",
// and singular and plural alike.
const senses = (card: Card) =>
  [card.gloss, ...card.meanings]
    .join(";")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(/[;,]/)
    .map((sense) =>
      (sense.match(/[a-z0-9']+/g) ?? [])
        .filter((word) => !["to", "a", "an", "the"].includes(word))
        .map(singular)
        .join(" "),
    )
    .filter(Boolean);

// Three wrong options: of the word's level and part of speech, then of its
// level, then of the levels under it, nearest first. Never a synonym from any
// group the word is in, never one that shares a meaning with it, and no two
// options that read the same. Null when there are not three.
export function wrongOptions(
  word: Card,
  cards: readonly Card[],
  groups: readonly (readonly string[])[],
  random: () => number,
): readonly Card[] | null {
  const synonyms = new Set(groups.filter((g) => g.includes(word.id)).flat());
  const pos = parts(word);
  const own = new Set(senses(word));
  const tiers = [
    cards.filter(
      (c) => c.level === word.level && parts(c).some((p) => pos.includes(p)),
    ),
    cards.filter((c) => c.level === word.level),
    ...Array.from({ length: word.level - 1 }, (_, i) =>
      cards.filter((c) => c.level === word.level - 1 - i),
    ),
  ];
  const chosen: Card[] = [];
  for (const tier of tiers) {
    for (const card of shuffled(tier, random)) {
      const taken = [word, ...chosen].some(
        (c) => c.word === card.word || gloss(c) === gloss(card),
      );
      if (taken || synonyms.has(card.id)) continue;
      // It would be a second right answer.
      if (senses(card).some((sense) => own.has(sense))) continue;
      chosen.push(card);
      if (chosen.length === WRONG) return chosen;
    }
  }
  return null;
}

// One round: up to 15 met words, mostly of the learner's level. A word without
// three wrong options is skipped and another takes its place. `cards` are all
// of HSK 1 to `level`.
export function makeRound(
  cards: readonly Card[],
  level: number,
  items: readonly ReviewItem[],
  groups: readonly (readonly string[])[],
  random: () => number = Math.random,
) {
  const met = shuffled(metWords(cards, level, items), random);
  const active = met.filter((card) => card.level === level);
  const lower = Array.from({ length: level - 1 }, (_, i) =>
    met.filter((card) => card.level === i + 1),
  );
  const share = lower.flatMap((words) => words.slice(0, LOWER));
  const own = active.slice(0, ROUND - share.length);
  const order = new Set([
    ...own,
    ...share,
    ...active,
    ...lower.flatMap((words) => words),
  ]);
  const questions: Question[] = [];
  const skipped: Card[] = [];
  for (const word of order) {
    if (questions.length === ROUND) break;
    const wrong = wrongOptions(word, cards, groups, random);
    if (wrong)
      questions.push({ word, options: shuffled([word, ...wrong], random) });
    else skipped.push(word);
  }
  return { questions: shuffled(questions, random), skipped };
}

// What a finished round stores: each missed word due now, unless it already is.
// Its history stays as it was. `basedOn` names the state it was worked out
// from, so a copy that is behind overwrites nothing (docs/contracts/app.md).
export function pulledForward(
  missed: readonly Card[],
  items: readonly ReviewItem[],
  now: Date,
): ReviewUpdate[] {
  const ids = new Set(missed.map((card) => card.id));
  return items.flatMap((item) => {
    if (!ids.has(item.itemKey)) return [];
    const next = pullForward(item, now);
    if (next === item) return [];
    return [
      {
        ...next,
        kind: "word",
        itemKey: item.itemKey,
        level: item.level,
        basedOn: item.lastReviewedAt,
      },
    ];
  });
}
