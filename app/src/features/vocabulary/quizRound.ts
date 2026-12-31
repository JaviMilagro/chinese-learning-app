// The word quiz: which words it asks, what it offers beside the answer, and
// what a missed word does to the schedule (docs/vocabulary.md 5.5 and 9.9 to
// 9.11, docs/srs.md, Vocabulary Word quiz).

import type { ReviewItem, ReviewUpdate } from "../../data/functions";
import { parts, rankWords, senses } from "../../lib/games";
import { shuffled } from "../../lib/shuffle";
import { answerMiss } from "../../lib/srs";
import type { Card } from "../../lib/words";

export const ROUND = 10;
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

const gloss = (card: Card) => card.gloss.trim().toLowerCase();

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

// One round: up to 10 met words, in the games' order (lib/games, rankWords),
// mostly of the learner's level. A word without
// three wrong options is skipped and another takes its place. `cards` are all
// of HSK 1 to `level`.
export function makeRound(
  cards: readonly Card[],
  level: number,
  items: readonly ReviewItem[],
  groups: readonly (readonly string[])[],
  random: () => number = Math.random,
) {
  const met = rankWords(metWords(cards, level, items), {
    level,
    history: {},
    items,
    random,
  });
  const active = met.filter((card) => card.level === level);
  const lower = Array.from({ length: level - 1 }, (_, i) =>
    met.filter((card) => card.level === i + 1),
  );
  const share = lower.flatMap((words) => words.slice(0, LOWER));
  const own = active.slice(0, ROUND - share.length);
  // What the learner's level cannot fill, the lower ones do in turn.
  const inTurn = Array.from({ length: met.length }, (_, turn) =>
    lower.flatMap((words) => words.slice(turn, turn + 1)),
  ).flat();
  const order = new Set([...own, ...share, ...active, ...inTurn]);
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
// Its history stays as it was.
export function pulledForward(
  missed: readonly Card[],
  items: readonly ReviewItem[],
  now: Date,
): ReviewUpdate[] {
  const ids = new Set(missed.map((card) => card.id));
  return items.flatMap((item) => {
    if (!ids.has(item.itemKey)) return [];
    // A miss, as the games have it: the right days go too.
    const next = answerMiss(item, now);
    if (!next) return [];
    return [
      { ...next, kind: "word", itemKey: item.itemKey, level: item.level },
    ];
  });
}
