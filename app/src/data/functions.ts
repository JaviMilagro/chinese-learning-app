// The data functions of docs/contracts/app.md. Features call these and never
// Supabase itself.

import { useMemo, useSyncExternalStore } from "react";
import { currentLearner, currentView, subscribeView } from "./learner";
import type { Write } from "./outbox";
import {
  toUpdateRow,
  type Kind,
  type ReviewUpdate,
  type SaveItem,
} from "./rows";

async function queue(write: Write): Promise<void> {
  const { outbox } = await currentLearner();
  await outbox.add({ ...write, at: new Date().toISOString() });
}

const useView = () => useSyncExternalStore(subscribeView, currentView);

// Undefined while unknown, null when the user has no profile yet.
export function useProfile() {
  return useView().profile;
}

// Undefined until the rows have been read once.
export function useReviewItems(kind: Kind) {
  const { items } = useView();
  return useMemo(
    () => items?.filter((item) => item.kind === kind),
    [items, kind],
  );
}

export function setLevel(level: number): Promise<void> {
  return queue({ fn: "set_level", args: { p_level: level } });
}

export async function putReviews(items: ReviewUpdate[]): Promise<void> {
  if (items.length === 0) return;
  await queue({
    fn: "put_reviews",
    args: { p_items: items.map(toUpdateRow) },
  });
}

async function save(
  kind: "word" | "character",
  items: SaveItem[],
  from: "talk" | "test",
): Promise<void> {
  if (items.length === 0) return;
  await queue({
    fn: "save_items",
    args: {
      p_kind: kind,
      p_source: `saved_from_${from}`,
      p_items: items.map(({ itemKey, level, snapshot }) => ({
        item_key: itemKey,
        level,
        snapshot,
      })),
    },
  });
}

export const saveWords = (words: SaveItem[], from: "talk" | "test") =>
  save("word", words, from);

export const saveCharacters = (chars: SaveItem[], from: "talk" | "test") =>
  save("character", chars, from);
