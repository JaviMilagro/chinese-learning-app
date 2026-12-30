// The database's rows, the app's names for them, and the screen's view of the
// rows with the unsent writes on top (docs/contracts/app.md, Offline).

import { NEW_STATE, type Rating, type SrsState } from "../lib/srs";
import type { Refused, Write } from "./outbox";
import {
  resultsOf,
  retestsOf,
  waitingMocksOf,
  type ResultRow,
  type SubmissionRow,
  type RetestItem,
  type RetestRow,
  type TestResult,
  type WaitingMock,
} from "./results";

export type Kind = "word" | "character" | "clip";
// Where a learner saved an item from.
export type From = "talk" | "test";
type Source = "level" | `saved_from_${From}`;
export type SavedKind = Exclude<Kind, "clip">;
// The database functions a learner's writes are queued for.
// And the three writes straight to a table (remote.ts).
export type QueuedFn =
  | "set_level"
  | "put_reviews"
  | "save_items"
  | "add_retests"
  | "clear_retest"
  | "save_quiz_result"
  | "submit_mock";

// What a write reads or changes on the server. None: nothing another write
// does. "*", for a write this version does not know: everything.
function touches({ fn, args }: Write): string[] {
  const items = (kind?: Kind) =>
    (args.p_items as UpdateRow[]).map(
      (item) => `${kind ?? item.kind} ${item.item_key}`,
    );
  switch (fn as QueuedFn) {
    case "put_reviews":
      return items();
    // A saved word takes the learner's level of that moment.
    case "save_items":
      return ["level", ...items(args.p_kind as Kind)];
    case "set_level":
      return ["level"];
    // The list is in the order the items were added.
    case "add_retests":
    case "clear_retest":
      return ["retest"];
    // And the newest result is the last one stored.
    case "save_quiz_result":
      return ["quiz"];
    case "submit_mock":
      return [];
    default:
      return ["*"];
  }
}

// Asked about the writes of the queue in their order: whether each may be sent
// while those ahead of it are still unsent (docs/contracts/app.md, Offline).
export function inTurn(): (write: Write) => boolean {
  const ahead = new Set<string>();
  return (write) => {
    const keys = touches(write);
    const held =
      keys.length > 0 &&
      (ahead.has("*") ||
        (keys.includes("*")
          ? ahead.size > 0
          : keys.some((key) => ahead.has(key))));
    for (const key of keys) ahead.add(key);
    return !held;
  };
}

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
  // Only in what is sent: it is no column.
  based_on?: string | null;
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
  ...(item.basedOn !== undefined && { based_on: item.basedOn }),
});

export const toSaveRow = ({ itemKey, level, snapshot }: SaveItem) => ({
  item_key: itemKey,
  level,
  snapshot,
});

const toItem = (row: ReviewRow): ReviewItem => ({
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

const toProfile = (row: ProfileRow): Profile => ({
  name: row.display_name,
  hskLevel: row.hsk_level,
  highestUnlockedLevel: row.highest_unlocked_level,
  onboarded: row.onboarded,
});

// A row nothing is known about yet. It also names the columns to read.
const BLANK: ReviewRow = {
  ...toUpdateRow({ ...NEW_STATE, kind: "word", itemKey: "", level: 1 }),
  source: "level",
  saved_at: null,
  saved_at_level: null,
  snapshot: null,
};
export const ITEM_COLUMNS = Object.keys(BLANK).join(",");
export const PROFILE_COLUMNS = Object.keys({
  display_name: 0,
  hsk_level: 0,
  highest_unlocked_level: 0,
  onboarded: 0,
} satisfies Record<keyof ProfileRow, 0>).join(",");

// put_reviews skips a write made by a copy that was behind (docs/srs.md, State
// per item; supabase/migrations/0003_review_overwrite.sql).
export function isBehind(update: UpdateRow, stored: UpdateRow): boolean {
  const { started_at: started, last_reviewed_at: reviewed } = stored;
  const before = (time: string | null | undefined, other: string) =>
    !time || Date.parse(time) < Date.parse(other);
  if (started) {
    const own = update.started_at;
    if (!own || Date.parse(own) !== Date.parse(started)) return true;
  }
  if (!reviewed) return false;
  if (before(update.last_reviewed_at, reviewed)) return true;
  return update.based_on !== undefined && before(update.based_on, reviewed);
}

// A state the server did not take, named by its item and review time.
const stateOf = (item: UpdateRow, reviewed: string) =>
  `${item.kind} ${item.item_key} ${String(Date.parse(reviewed))}`;

const sameTime = (a: string | null, b: string | null) =>
  a === b || (!!a && !!b && Date.parse(a) === Date.parse(b));

// What a sent put_reviews left out, told from the rows read back after it. The
// progress says so: not the review time, which the server caps, nor the due
// date, which another device's quiz moves without a review.
export function lostStates(sent: UpdateRow[], stored: UpdateRow[]): string[] {
  const rows = new Map(stored.map((r) => [`${r.kind} ${r.item_key}`, r]));
  return sent.flatMap((item) => {
    const row = rows.get(`${item.kind} ${item.item_key}`);
    const reviewed = item.last_reviewed_at;
    // A time the server has too does not tell the two states apart, and a mark
    // on it would leave out everything rated from the server's own row.
    if (!row || !reviewed || sameTime(row.last_reviewed_at, reviewed))
      return [];
    const taken =
      row.reps === item.reps &&
      row.interval_days === item.interval_days &&
      row.ease === item.ease &&
      row.lapses === item.lapses &&
      row.last_rating === item.last_rating &&
      sameTime(row.started_at, item.started_at);
    return taken ? [] : [stateOf(item, reviewed)];
  });
}

// A write without what was computed from a state the server did not take: it
// would carry that state past the newer one the server kept. An update that
// keeps that state's review time is that state still. Null when nothing is
// left. What is left out here is added to `lost`, for what was built on it.
export function withoutLost<W extends Write>(
  write: W,
  lost: Set<string>,
): W | null {
  if (write.fn !== "put_reviews") return write;
  const items = write.args.p_items as UpdateRow[];
  const kept = items.filter((item) => {
    const built = [item.based_on, item.last_reviewed_at].some(
      (time) => !!time && lost.has(stateOf(item, time)),
    );
    if (!built) return true;
    if (item.last_reviewed_at) lost.add(stateOf(item, item.last_reviewed_at));
    return false;
  });
  if (kept.length === items.length) return write;
  return kept.length
    ? { ...write, args: { ...write.args, p_items: kept } }
    : null;
}

export interface View {
  // Undefined until known; null when the user has no profile.
  profile: Profile | null | undefined;
  // Undefined until the rows have been read once.
  items: ReviewItem[] | undefined;
  // The same for the retest list and the test results.
  retests: RetestItem[] | undefined;
  results: TestResult[] | undefined;
  // The Writing answers of every mock. Undefined until read once.
  submissions: SubmissionRow[] | undefined;
  // Mocks not sent yet. Undefined until the device is read.
  waitingMocks: WaitingMock[] | undefined;
  // The mock under way, as text (null: none). Undefined until the device is read.
  exam: string | null | undefined;
  // The English help picked for Talk To Me (null: none). The same.
  talkHelp: string | null | undefined;
  // Whether that call shows pinyin, "on" or "off" (null: not picked). The same.
  talkPinyin: string | null | undefined;
  // What the games remember (null: nothing yet). The same.
  games: object | null | undefined;
  // When Listening's clips were finished here (null: none yet). The same.
  heard: object | null | undefined;
  // Writes the server refused and the learner has not dismissed.
  refused: readonly Refused[];
}

export const EMPTY_VIEW: View = {
  profile: undefined,
  items: undefined,
  retests: undefined,
  results: undefined,
  submissions: undefined,
  waitingMocks: undefined,
  exam: undefined,
  talkHelp: undefined,
  talkPinyin: undefined,
  games: undefined,
  heard: undefined,
  refused: [],
};

// The writes as the server will apply them (supabase/migrations/), so the change
// shows at once.
export function viewOf(
  saved: {
    profile?: ProfileRow | null;
    // Kept from a write's answer before anything was read.
    first?: ProfileRow;
    rows: ReviewRow[];
    retests?: RetestRow[];
    results?: ResultRow[];
    submissions?: SubmissionRow[];
  },
  unsent: readonly Write[],
): Omit<
  View,
  "refused" | "exam" | "talkHelp" | "talkPinyin" | "games" | "heard"
> {
  let profile = saved.profile === undefined ? saved.first : saved.profile;
  const rows = new Map(saved.rows.map((r) => [`${r.kind} ${r.item_key}`, r]));

  for (const { fn, args, at = null } of unsent) {
    if (fn === "set_level" && profile)
      profile = { ...profile, hsk_level: args.p_level as number };
    if (fn === "put_reviews")
      for (const update of args.p_items as UpdateRow[]) {
        const key = `${update.kind} ${update.item_key}`;
        const old = rows.get(key);
        if (old && isBehind(update, old)) continue;
        rows.set(key, {
          ...BLANK,
          ...old,
          ...update,
          // The server keeps the level of an item it has.
          level: old?.level ?? update.level,
        });
      }
    if (fn === "save_items")
      for (const item of args.p_items as ReturnType<typeof toSaveRow>[]) {
        const kind = args.p_kind as Kind;
        const key = `${kind} ${item.item_key}`;
        const old = rows.get(key);
        if (old && old.source !== "level") continue;
        rows.set(key, {
          ...(old ?? {
            ...BLANK,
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
    retests: retestsOf(saved.retests, unsent),
    results: resultsOf(saved.results, unsent),
    submissions: saved.submissions,
    waitingMocks: waitingMocksOf(unsent),
  };
}
