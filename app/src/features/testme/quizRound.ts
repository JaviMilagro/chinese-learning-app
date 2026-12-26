// Which questions a quiz asks, and what counts as right (docs/test-me.md §1,
// §5.6).

import type { TestItem } from "../../lib/content-types";
import type { Skill } from "./picks";

// An option's letter, or the order the tiles were tapped in. Null is "I'm not
// sure", which counts as missed.
export type Answer = string | readonly number[] | null;

// A type with neither has no screen yet.
export const canAsk = (item: TestItem) =>
  item.options.length > 0 || item.prompt.tiles !== undefined;

const shuffled = <T>(items: readonly T[], random: () => number) =>
  items
    .map((item) => ({ item, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);

// `size` questions, or all there are: spread evenly over the skills, those the
// learner has not had first, in a mixed order.
export function chooseQuestions(
  items: readonly TestItem[],
  skills: readonly Skill[],
  size: number,
  had: ReadonlySet<string>,
  random: () => number = Math.random,
): TestItem[] {
  const waiting = shuffled(skills, random).map((skill) =>
    shuffled(
      items.filter((item) => item.skill === skill && canAsk(item)),
      random,
    ).sort((a, b) => Number(had.has(a.itemId)) - Number(had.has(b.itemId))),
  );
  const chosen: TestItem[] = [];
  // One from each skill in turn, so that no two skills differ by more than one.
  while (chosen.length < size && waiting.some((queue) => queue.length > 0))
    for (const queue of waiting) {
      const next = chosen.length < size ? queue.shift() : undefined;
      if (next) chosen.push(next);
    }
  return shuffled(chosen, random);
}

// The words of the tiles, in the order given.
export const sentenceOf = (item: TestItem, order: readonly number[]) =>
  order.map((i) => item.prompt.tiles?.[i]?.hanzi ?? "");

export function isRight(item: TestItem, answer: Answer): boolean {
  if (answer === null) return false;
  if (typeof answer === "string") return answer === item.answer.correctKey;
  const { correctOrder, otherOrders = [] } = item.answer;
  // By the words, not the tiles: two tiles may hold the same word.
  const given = sentenceOf(item, answer).join("\n");
  return [correctOrder, ...otherOrders].some(
    (order) => order?.join("\n") === given,
  );
}
