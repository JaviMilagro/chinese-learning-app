// The gap-fill: six-word banks and the pinyin of a sentence with its word taken
// out (docs/vocabulary.md 5.3 and 9.4, docs/hsk-exam-format.md 12.3).

import type { ReviewItem } from "../../data/functions";
import type { Card } from "../../lib/words";

const BANK = 6;
const GAPS = 5;

export interface Bank {
  // The words a gap asks for, five at most.
  words: readonly Card[];
  // Six, lettered A to F: the words asked for and the spares.
  options: readonly Card[];
}

function shuffled<T>(list: readonly T[], random: () => number): T[] {
  return list
    .map((value) => ({ value, key: random() }))
    .toSorted((a, b) => a.key - b.key)
    .map(({ value }) => value);
}

// Banks for the words to be asked, in their order. No bank holds two words that
// could fill the same gap: a word and its synonym, or two senses of one word.
// Spares are of the learner's level, those studied most recently first, and are
// only ever in the bank. `cards` are all of the learner's level at least.
export function makeBanks(
  words: readonly Card[],
  level: number,
  cards: readonly Card[],
  items: readonly ReviewItem[],
  groups: readonly (readonly string[])[],
  random: () => number = Math.random,
): Bank[] {
  const clash = (a: Card, b: Card) =>
    a.word === b.word ||
    groups.some((group) => group.includes(a.id) && group.includes(b.id));
  const fits = (card: Card, bank: readonly Card[]) =>
    !bank.some((other) => clash(card, other));

  const sets: Card[][] = [];
  for (const word of new Set(words)) {
    const set = sets.find((s) => s.length < GAPS && fits(word, s));
    if (set) set.push(word);
    else sets.push([word]);
  }

  const studied = new Map(
    items.flatMap((item) => {
      const at = item.lastReviewedAt ?? item.startedAt;
      return at === null ? [] : [[item.itemKey, at] as const];
    }),
  );
  const own = shuffled(
    cards.filter((card) => card.level === level),
    random,
  ).toSorted((a, b) =>
    (studied.get(b.id) ?? "").localeCompare(studied.get(a.id) ?? ""),
  );
  return sets.map((set) => {
    const options = [...set];
    for (const card of own) {
      if (options.length === BANK) break;
      if (fits(card, options)) options.push(card);
    }
    return { words: set, options: shuffled(options, random) };
  });
}

const VOWEL = "[aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜ]";
// One syllable. An n, ng or r before a vowel begins the next one, which pinyin
// writes an apostrophe to prevent.
const SYLLABLE = new RegExp(
  `(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?${VOWEL}+` +
    `(?:ng(?!${VOWEL})|n(?!${VOWEL}))?(?:r(?!${VOWEL}))?`,
  "giu",
);
const HANZI = /\p{Script=Han}/gu;

// The sentence's pinyin on each side of the gap. Its syllables are counted
// against the hanzi, not searched for the word's pinyin: a tone changes in a
// sentence (yī, yí) and a short word is inside others (shí, xiǎoshí).
export function gapPinyin({ word, example }: Card) {
  const sentence = example.pinyin.normalize("NFC");
  const chars = (example.before + word + example.after).match(HANZI) ?? [];
  // Where each hanzi's pinyin starts and ends.
  const spans: { start: number; end: number }[] = [];
  for (const { 0: syllable, index } of sentence.matchAll(SYLLABLE)) {
    const span = { start: index, end: index + syllable.length };
    spans.push(span);
    // 哪儿 is one syllable, nǎr, for two hanzi.
    const erhua = /r$/i.test(syllable) && !/^[eēéěè]r$/i.test(syllable);
    if (erhua && chars[spans.length] === "儿") spans.push(span);
  }
  const from = (example.before.match(HANZI) ?? []).length;
  const first = spans[from];
  const last = spans[from + (word.match(HANZI) ?? []).length - 1];
  if (spans.length !== chars.length || !first || !last)
    throw new Error(`pinyin does not match the sentence of ${word}`);
  return {
    before: sentence.slice(0, first.start).trimEnd(),
    after: sentence.slice(last.end).trimStart(),
  };
}
