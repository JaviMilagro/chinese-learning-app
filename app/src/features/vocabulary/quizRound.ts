// The word quiz: which words it asks and what it offers beside the answer
// (docs/vocabulary.md 5.5 and 9.9 to 9.11).

import type { ReviewItem } from "../../data/functions";
import {
  drawWords,
  gameWords,
  parts,
  ROUND,
  senses,
  type Remembered,
} from "../../lib/games";
import { shuffled } from "../../lib/shuffle";
import type { Card } from "../../lib/words";

const WRONG = 3;

export interface Question {
  word: Card;
  // Four, the word among them.
  options: readonly Card[];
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

// One round: 10 words drawn from all the games' words, met or not
// (lib/games, drawWords). A word without three wrong options is skipped and
// another takes its place. `cards` are all of HSK 1 to `level`.
export function makeRound(
  cards: readonly Card[],
  level: number,
  items: readonly ReviewItem[],
  groups: readonly (readonly string[])[],
  // What the device remembers of words.
  device: Remembered,
  random: () => number = Math.random,
) {
  const order = drawWords(gameWords(cards, level), {
    level,
    items,
    ...device,
    random,
  });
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
