// The database's rows, the app's names for them, and the screen's view of the
// rows with the unsent writes on top (docs/contracts/app.md, Offline).

import { NEW_STATE, type Rating, type SrsState } from "../lib/srs";
import type { Write } from "./outbox";

export type Kind = "word" | "character" | "clip";
export type Source = "level" | "saved_from_talk" | "saved_from_test";

export interface Profile {
  name: string;
  hskLevel: number | null;
  highestUnlockedLevel: number | null;
  onboarded: boolean;
}

export interface ProfileRow {
  display_name: string;
  hsk_level: number | null;
  highest_unlocked_level: number | null;
  onboarded: boolean;
}

// What putReviews stores: a state from lib/srs for one item.
export interface ReviewUpdate extends SrsState {
  kind: Kind;
  itemKey: string;
  level: number;
}

export interface SaveItem {
  itemKey: string;
  level: number;
  // { word, pinyin, meanings } of a word with no card in the app.
  snapshot?: object;
}

export interface ReviewItem extends ReviewUpdate {
  source: Source;
  savedAt: string | null;
  savedAtLevel: number | null;
  snapshot: object | null;
}

export interface UpdateRow {
  kind: Kind;
  item_key: string;
  level: number;
  started_at: string | null;
  reps: number;
  interval_days: number;
  ease: number;
  lapses: number;
  last_rating: Rating | null;
  last_reviewed_at: string | null;
  due_at: string | null;
}

export interface ReviewRow extends UpdateRow {
  source: Source;
  saved_at: string | null;
  saved_at_level: number | null;
  snapshot: object | null;
}

// Timestamps pass through as they are: the server stores microseconds, and a
// lastReviewedAt cut to milliseconds would make put_reviews skip the row.
export const toUpdateRow = (item: ReviewUpdate): UpdateRow => ({
  kind: item.kind,
  item_key: item.itemKey,
  level: item.level,
  started_at: item.startedAt,
  reps: item.reps,
  interval_days: item.intervalDays,
  ease: item.ease,
  lapses: item.lapses,
  last_rating: item.lastRating,
  last_reviewed_at: item.lastReviewedAt,
  due_at: item.dueAt,
});

export const toItem = (row: ReviewRow): ReviewItem => ({
  kind: row.kind,
  itemKey: row.item_key,
  level: row.level,
  startedAt: row.started_at,
  reps: row.reps,
  intervalDays: row.interval_days,
  ease: row.ease,
  lapses: row.lapses,
  lastRating: row.last_rating,
  lastReviewedAt: row.last_reviewed_at,
  dueAt: row.due_at,
  source: row.source,
  savedAt: row.saved_at,
  savedAtLevel: row.saved_at_level,
  snapshot: row.snapshot,
});

export const toProfile = (row: ProfileRow): Profile => ({
  name: row.display_name,
  hskLevel: row.hsk_level,
  highestUnlockedLevel: row.highest_unlocked_level,
  onboarded: row.onboarded,
});

const unstudied = toUpdateRow({
  ...NEW_STATE,
  kind: "word",
  itemKey: "",
  level: 1,
});

export interface View {
  // Undefined until known; null when the user has no profile.
  profile: Profile | null | undefined;
  // Undefined until the rows have been read once.
  items: ReviewItem[] | undefined;
}

export const EMPTY_VIEW: View = { profile: undefined, items: undefined };

// The writes as the server will apply them (docs/contracts/schema.sql), so the
// change shows at once.
export function viewOf(
  saved: { profile?: ProfileRow | null; rows: ReviewRow[] },
  unsent: readonly Write[],
): View {
  let profile = saved.profile;
  const rows = new Map(saved.rows.map((r) => [`${r.kind} ${r.item_key}`, r]));

  for (const { fn, args, at = null } of unsent) {
    if (fn === "set_level" && profile)
      profile = { ...profile, hsk_level: args.p_level as number };
    if (fn === "put_reviews")
      for (const update of args.p_items as UpdateRow[]) {
        const key = `${update.kind} ${update.item_key}`;
        const old = rows.get(key);
        rows.set(key, {
          source: "level",
          saved_at: null,
          saved_at_level: null,
          snapshot: null,
          ...old,
          ...update,
          started_at: old?.started_at ?? update.started_at,
        });
      }
    if (fn === "save_items")
      for (const item of args.p_items as SaveItem[] & UpdateRow[]) {
        const kind = args.p_kind as Kind;
        const key = `${kind} ${item.item_key}`;
        const old = rows.get(key);
        if (old && old.source !== "level") continue;
        rows.set(key, {
          ...(old ?? {
            ...unstudied,
            kind,
            item_key: item.item_key,
            level: item.level,
          }),
          source: args.p_source as Source,
          saved_at: at,
          saved_at_level: profile?.hsk_level ?? null,
          snapshot: item.snapshot ?? null,
        });
      }
  }

  return {
    profile: profile && toProfile(profile),
    items:
      saved.profile === undefined ? undefined : [...rows.values()].map(toItem),
  };
}
