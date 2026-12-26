import { useCallback } from "react";
import { wordsOfLevel, type Card } from "../../lib/words";
import { useLoaded } from "../../ui/WhenRead";
import { inBrowseOrder } from "./catalog";

// The cards of HSK 1 to `level`. The caller is keyed by the level, so that a
// level never shows another one's words.
export function useCards(level: number) {
  const load = useCallback(async () => {
    const levels = Array.from({ length: level }, (_, i) => i + 1);
    const lists = await Promise.all(levels.map(wordsOfLevel));
    return inBrowseOrder(lists.flat());
  }, [level]);
  return useLoaded<readonly Card[]>(load);
}
