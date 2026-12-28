// Where a missed question goes (docs/test-me.md §5.4).

import { useEffect, useSyncExternalStore } from "react";
import {
  addToRetest,
  saveCharacters,
  saveWords,
  useRetest,
  useReviewItems,
  useUserId,
} from "./functions";
import { characters } from "../lib/characters";
import type { TestItem } from "../lib/content-types";
import { findWord, wordsOfLevel } from "../lib/words";

// The level of the card: a quiz may ask a word of a lower level.
async function cardLevel(id: string, highest: number) {
  for (let level = highest; level > 1; level--)
    if (await findWord(id, level)) return level;
  return 1;
}

// Reads the lists `cardLevel` looks in, as soon as a quiz or its results open,
// so that a tap does not wait for a download. One that fails is asked again then.
export function useCardLevels(highest: number) {
  useEffect(() => {
    for (let level = 2; level <= highest; level++)
      wordsOfLevel(level).catch(() => undefined);
  }, [highest]);
}

// Words tapped and not yet in the learner's lists: they show as saved at once,
// on every screen, and are saved even if the screen has gone. Each is kept under
// the learner who tapped it, so another one does not see it.
let sending: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const mark = (ids: readonly string[], on: boolean) => {
  const next = new Set(sending);
  for (const id of ids)
    if (on) next.add(id);
    else next.delete(id);
  sending = next;
  for (const listener of listeners) listener();
};

// What of a question says where it goes.
type Routed = Pick<TestItem, "itemId" | "level"> & {
  review: Pick<
    TestItem["review"],
    "destination" | "vocabWordId" | "targetChar"
  >;
};

// Which of the questions are where they belong, and the way to send the rest.
export function useRouting() {
  const words = useReviewItems("word");
  const chars = useReviewItems("character");
  const retests = useRetest();
  const pending = useSyncExternalStore(subscribe, () => sending);
  const user = useUserId();
  const mine = (itemId: string) => `${user ?? ""} ${itemId}`;
  const saved = (rows: typeof words, key: string) =>
    rows?.some((row) => row.itemKey === key && row.savedAt !== null) ?? false;

  const sent = ({ itemId, review }: Routed) => {
    if (review.destination === "vocabulary") {
      if (!saved(words, review.vocabWordId ?? ""))
        return pending.has(mine(itemId));
      // It is there, so the list speaks for it from now on.
      (sending as Set<string>).delete(mine(itemId));
      return true;
    }
    if (review.destination === "writing")
      return saved(chars, review.targetChar ?? "");
    return retests?.some((retest) => retest.itemId === itemId) ?? false;
  };

  const send = async (items: readonly Routed[]) => {
    const to = (destination: TestItem["review"]["destination"]) =>
      items.filter((item) => item.review.destination === destination);
    const vocabulary = to("vocabulary");
    const ids = vocabulary.map((item) => mine(item.itemId));
    mark(ids, true);
    try {
      await addToRetest(to("retest").map((item) => item.itemId));
      await saveCharacters(
        to("writing").flatMap(({ review }) => {
          const card = characters.find((c) => c.char === review.targetChar);
          return card ? [{ itemKey: card.char, level: card.level }] : [];
        }),
        "test",
      );
      await saveWords(
        await Promise.all(
          vocabulary.flatMap(({ level, review: { vocabWordId } }) =>
            vocabWordId
              ? [
                  cardLevel(vocabWordId, level).then((found) => ({
                    itemKey: vocabWordId,
                    level: found,
                  })),
                ]
              : [],
          ),
        ),
        "test",
      );
    } catch (error) {
      // The button comes back, to be tapped again.
      mark(ids, false);
      console.error(error);
    }
  };

  return { sent, send };
}
