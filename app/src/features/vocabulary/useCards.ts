import { useEffect, useState } from "react";
import { wordsOfLevel, type Card } from "../../lib/words";
import { inBrowseOrder } from "./catalog";

// The cards of HSK 1 to `level`. Undefined while loading. The caller is keyed
// by the level, so that a level never shows another one's words.
export function useCards(level: number) {
  const [cards, setCards] = useState<readonly Card[] | "failed">();
  useEffect(() => {
    const levels = Array.from({ length: level }, (_, i) => i + 1);
    Promise.all(levels.map(wordsOfLevel)).then(
      (lists) => {
        setCards(inBrowseOrder(lists.flat()));
      },
      () => {
        setCards("failed");
      },
    );
  }, [level]);
  return cards;
}
