// The items of one part in order, and the answers given to them
// (docs/test-me-speaking.md). Kept in memory only.

import { useState } from "react";
import type { Heard } from "./useRecording";

export interface Answer extends Heard {
  itemId: string;
}

export function useAnswers<Item extends { id: string }>(
  items: readonly Item[],
  // Drops what belongs to the item left behind.
  reset: () => void,
  // The answers given, one for each item that was not skipped.
  onDone: (answers: Answer[], capped?: boolean) => void,
) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const item = items[index] as Item;

  // To the next item, with the answer to this one if it has one. True while
  // there is one to go to.
  const next = (heard?: Heard) => {
    const all = heard ? [...answers, { itemId: item.id, ...heard }] : answers;
    reset();
    if (index + 1 >= items.length) {
      onDone(all);
      return false;
    }
    setAnswers(all);
    setIndex(index + 1);
    return true;
  };

  // Ends the part where it is, at the day's limit.
  const finish = () => {
    reset();
    onDone(answers, true);
  };

  return { item, index, count: items.length, next, finish };
}
