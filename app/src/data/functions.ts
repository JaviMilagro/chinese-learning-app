// The data functions of docs/contracts/app.md. Features call these and never
// Supabase itself.

import { useMemo, useSyncExternalStore } from "react";
import { selectable } from "../lib/levels";
import {
  currentLearner,
  currentUserId,
  currentView,
  subscribeView,
} from "./learner";
import type { Write } from "./outbox";
import {
  askedOf,
  levelOfItem,
  toResultRow,
  type QuizResult,
  type TestResult,
} from "./results";
import {
  toSaveRow,
  toUpdateRow,
  type From,
  type Kind,
  type ReviewUpdate,
  type SavedKind,
  type QueuedFn,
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
export type { Missed, QuizResult, RetestItem, TestResult } from "./results";

const saveExam = async (session: unknown) => {
  const learner = await currentLearner();
  await learner.setExam(session === null ? null : JSON.stringify(session));
};

// The learner's one mock under way, kept on this device alone, so that signing
// out wipes it (docs/contracts/app.md). It is plain JSON data. Undefined until
// read, null when there is none. The setter resolves once it is stored.
export function useExamSession() {
  const text = useView().exam;
  // The same object until another is stored.
  const session = useMemo(
    (): unknown => (typeof text === "string" ? JSON.parse(text) : text),
    [text],
  );
  return [session, saveExam] as const;
}

// One entry for each key, the last one given: a write must not name the same
// row twice.
const lastOfEach = <T>(items: T[], keyOf: (item: T) => string) => [
  ...new Map(items.map((item) => [keyOf(item), item])).values(),
];

async function queue(write: Write & { fn: QueuedFn }): Promise<void> {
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
  const open = selectable(
    currentView().profile ?? { highestUnlockedLevel: null },
  );
  if (!open.some(({ id }) => id === level))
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

// The retest list, oldest first. Undefined until it has been read once.
export function useRetest() {
  return useView().retests;
}

// An item already on the list keeps its place. Throws for an id that does not
// say its level.
export async function addToRetest(itemIds: string[]): Promise<void> {
  if (itemIds.length === 0) return;
  await queue({
    fn: "add_retests",
    args: {
      p_items: [...new Set(itemIds)].map((id) => ({
        item_id: id,
        level: levelOfItem(id),
      })),
    },
  });
}

export async function clearRetest(itemId: string): Promise<void> {
  await queue({ fn: "clear_retest", args: { p_item_id: itemId } });
}

export async function saveQuizResult(result: QuizResult): Promise<void> {
  await queue({
    fn: "save_quiz_result",
    args: { p_result: toResultRow(result) },
  });
}

// The ids of the questions asked in the quizzes of a level, over those the
// device holds and those waiting to be sent, each once. Undefined until the
// results have been read once.
export function useAskedItems(level: number): string[] | undefined {
  const { results } = useView();
  return useMemo(() => results && askedOf(results, level), [results, level]);
}

// The newest result of that mode, at that level or at any. Undefined until the
// results have been read once, null when there is none.
export function useLatestResult(
  mode: TestResult["mode"],
  level?: number,
): TestResult | null | undefined {
  const { results } = useView();
  if (!results) return undefined;
  return (
    results.find(
      (r) => r.mode === mode && (level === undefined || r.level === level),
    ) ?? null
  );
}
