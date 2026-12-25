import { useEffect, useState } from "react";
import { wordsOfLevel, type Card } from "../../lib/words";
import { inBrowseOrder } from "./catalog";

// Kept once read, so that coming back to a list draws it at once, where it was.
const read = new Map<number, readonly Card[]>();

// The cards of HSK 1 to `level`. Undefined while loading. The caller is keyed
// by the level, so that a level never shows another one's words.
export function useCards(level: number) {
  const [cards, setCards] = useState<readonly Card[] | "failed" | undefined>(
    () => read.get(level),
  );
  useEffect(() => {
    const levels = Array.from({ length: level }, (_, i) => i + 1);
    Promise.all(levels.map(wordsOfLevel)).then(
      (lists) => {
        const all = read.get(level) ?? inBrowseOrder(lists.flat());
        read.set(level, all);
        setCards(all);
      },
      () => {
        setCards("failed");
      },
    );
  }, [level]);
  return cards;
}
