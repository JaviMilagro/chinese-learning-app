import { useCallback, useEffect, useState } from "react";
import { wordsOfLevel, type Card } from "../../lib/words";
import { inBrowseOrder } from "./catalog";

export type Loaded<T> = T | "failed" | undefined;

// What `load` reads, once. Undefined while loading; `load` keeps its identity
// until there is something else to read.
export function useLoaded<T>(load: () => Promise<T>): Loaded<T> {
  const [value, setValue] = useState<Loaded<T>>();
  useEffect(() => {
    load().then(setValue, () => {
      setValue("failed");
    });
  }, [load]);
  return value;
}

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
