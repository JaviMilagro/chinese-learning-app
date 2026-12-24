// The data functions of docs/contracts/app.md. Features call these and never
// Supabase itself.

import { useMemo, useSyncExternalStore } from "react";
import { CONTENT_MAX_LEVEL } from "../lib/config";
import {
  currentLearner,
  currentUserId,
  currentView,
  subscribeView,
} from "./learner";
import type { Write } from "./outbox";
import {
  toSaveRow,
  toUpdateRow,
  type From,
  type Kind,
  type ReviewUpdate,
  type SavedKind,
  type SaveItem,
} from "./rows";

// The types a feature needs, so it imports from this file only.
export type {
  From,
  Kind,
  Profile,
  ReviewItem,
  ReviewUpdate,
  SaveItem,
} from "./rows";

// One entry for each key, the last one given: a write must not name the same
// row twice.
const lastOfEach = <T>(items: T[], keyOf: (item: T) => string) => [
  ...new Map(items.map((item) => [keyOf(item), item])).values(),
];

async function queue(write: Write): Promise<void> {
  const { outbox } = await currentLearner();
  await outbox.add({ ...write, at: new Date().toISOString() });
}

const useView = () => useSyncExternalStore(subscribeView, currentView);

// Who is signed in, or null. The app tree is keyed by it (App.tsx).
export function useUserId() {
  return useSyncExternalStore(subscribeView, currentUserId);
}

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

// docs/contracts/app.md, Levels: a level that cannot be picked is refused here,
// or it would show as current until the server refused it.
export async function setLevel(level: number): Promise<void> {
  // Refuses first when nobody is signed in.
  void currentLearner();
  const highest = Math.min(
    currentView().profile?.highestUnlockedLevel ?? 0,
    CONTENT_MAX_LEVEL,
  );
  if (!Number.isInteger(level) || level < 1 || level > highest)
    throw new Error(`HSK level ${String(level)} cannot be picked`);
  await queue({ fn: "set_level", args: { p_level: level } });
}

export async function putReviews(items: ReviewUpdate[]): Promise<void> {
  if (items.length === 0) return;
  await queue({
    fn: "put_reviews",
    args: {
      p_items: lastOfEach(items, (i) => `${i.kind} ${i.itemKey}`).map(
        toUpdateRow,
      ),
    },
  });
}

async function save(
  kind: SavedKind,
  items: SaveItem[],
  from: From,
): Promise<void> {
  if (items.length === 0) return;
  await queue({
    fn: "save_items",
    args: {
      p_kind: kind,
      p_source: `saved_from_${from}`,
      p_items: lastOfEach(items, (i) => i.itemKey).map(toSaveRow),
    },
  });
}

export const saveWords = (words: SaveItem[], from: From) =>
  save("word", words, from);

export const saveCharacters = (chars: SaveItem[], from: From) =>
  save("character", chars, from);
