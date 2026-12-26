// Which questions a quiz asks, and what counts as right (docs/test-me.md §1,
// §5.6).

import type { TestItem } from "../../lib/content-types";
import { shuffled } from "../../lib/shuffle";
import type { Skill } from "./picks";

// An option's letter, or the order the tiles were tapped in. Null is "I'm not
// sure", which counts as missed.
export type Answer = string | readonly number[] | null;

// A question has options, word tiles or a character to draw: any other type has
// no screen yet.
export const canAsk = (item: TestItem) =>
  item.options.length > 0 ||
  item.prompt.tiles !== undefined ||
  item.type === "write_char_pinyin";

// `size` questions, or all there are: spread evenly over the skills, those the
// learner has not had first, each word once, in a mixed order.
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
  const words = new Set<string>();
  // One from each skill in turn, so that no two skills differ by more than one.
  while (chosen.length < size && waiting.some((queue) => queue.length > 0))
    for (const queue of waiting) {
      if (chosen.length === size) break;
      // A word's first explanation would give away a second question on it,
      // so another word goes first while the skill has one.
      const fresh = queue.findIndex(
        (item) => !words.has(item.review.vocabWordId ?? ""),
      );
      const [next] = queue.splice(Math.max(fresh, 0), 1);
      if (!next) continue;
      chosen.push(next);
      if (next.review.vocabWordId) words.add(next.review.vocabWordId);
    }
  return shuffled(chosen, random);
}

// The words of the tiles, in the order given.
export const sentenceOf = (item: TestItem, order: readonly number[]) =>
  order.map((i) => item.prompt.tiles?.[i]?.hanzi ?? "");

export function isRight(item: TestItem, answer: Answer): boolean {
  if (answer === null) return false;
  // An option's letter, or the character drawn.
  if (typeof answer === "string")
    return answer === (item.answer.correctKey ?? item.answer.targetChar);
  const { correctOrder, otherOrders = [] } = item.answer;
  // By the words, not the tiles: two tiles may hold the same word.
  const given = sentenceOf(item, answer).join("\n");
  return [correctOrder, ...otherOrders].some(
    (order) => order?.join("\n") === given,
  );
}
