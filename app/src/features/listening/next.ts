// Which clip comes next, and what the screens say of each (docs/listening.md
// §3). All of it is told from the clip's review row and from what this device
// keeps of the clips finished on it.

import type { FinishedClips, ReviewItem } from "../../data/functions";
import { plural } from "../../lib/format";
import { daysUntil } from "../../lib/srs";
import { clipsToReview, recordingsOf, seconds, type Clip } from "./clips";
import type { Origin } from "./origin";
import { topicOf } from "./topics";

// What these read of a clip's row. A clip with a row is heard.
export type Row = Pick<
  ReviewItem,
  "itemKey" | "lastReviewedAt" | "lastRating" | "dueAt"
>;

export const byKey = <T extends Row>(rows: readonly T[]) =>
  new Map(rows.map((row) => [row.itemKey, row]));

const time = (at: string | null | undefined) => (at ? Date.parse(at) : 0);

// When a clip was last finished, on this device or as its row says; 0 if never.
export const finishedAt = (
  id: string,
  rows: ReadonlyMap<string, Row>,
  finished: FinishedClips,
) => Math.max(time(finished[id]?.at), time(rows.get(id)?.lastReviewedAt));

// Missed: the last attempt finished here missed a question, practice included.
// Where this device knows of none since the row's review, the row's rating.
export function isMissed(
  id: string,
  rows: ReadonlyMap<string, Row>,
  finished: FinishedClips,
): boolean {
  const row = rows.get(id);
  if (!row) return false;
  const here = finished[id];
  return here && time(here.at) >= time(row.lastReviewedAt)
    ? here.missed
    : row.lastRating === "again";
}

const sameDay = (at: number, now: Date) =>
  new Date(at).toDateString() === now.toDateString();

// Whether a clip can be played: with a connection (`stored` null) any can.
export const onDevice = (stored: ReadonlySet<string> | null, clip: Clip) =>
  stored === null || stored.has(clip.id);

export const byLength = (a: Clip, b: Clip) =>
  seconds(a) - seconds(b) || a.id.localeCompare(b.id);

export const longestAgo =
  (rows: ReadonlyMap<string, Row>, finished: FinishedClips) =>
  (a: Clip, b: Clip) =>
    finishedAt(a.id, rows, finished) - finishedAt(b.id, rows, finished) ||
    a.id.localeCompare(b.id);

// The next clip of a level's `clips`, or of one topic of them. `stored`: the
// clips on the device, or null with a connection. `justDone`: a clip finished
// this moment, whose row may not show it yet.
export function nextClip(
  clips: readonly Clip[],
  rows: readonly Row[],
  finished: FinishedClips,
  {
    topic,
    stored,
    justDone,
  }: {
    topic?: string | undefined;
    stored: ReadonlySet<string> | null;
    justDone?: string | undefined;
  },
  now: Date,
): Clip | undefined {
  const items = byKey(rows);
  const at = (id: string) =>
    id === justDone ? now.getTime() : finishedAt(id, items, finished);
  const last =
    clips.find((clip) => clip.id === justDone) ??
    clips
      .filter((clip) => at(clip.id) > 0)
      .toSorted((a, b) => at(b.id) - at(a.id))[0];
  const pool = clips.filter(
    (clip) =>
      (topic === undefined || topicOf(clip).slug === topic) &&
      onDevice(stored, clip),
  );
  // What was finished today waits, unless that is all there is.
  let open = pool.filter((clip) => !sameDay(at(clip.id), now));
  if (open.length === 0)
    open = pool.length > 1 ? pool.filter((clip) => clip !== last) : pool;

  const fresh = open.filter((clip) => !items.has(clip.id)).toSorted(byLength);
  if (fresh.length > 0) {
    if (topic !== undefined || !last) return fresh[0];
    const other = fresh
      .slice(0, 3)
      .find((clip) => topicOf(clip) !== topicOf(last));
    return other ?? fresh[0];
  }
  const oldest = open.toSorted(longestAgo(items, finished));
  return oldest.find((clip) => isMissed(clip.id, items, finished)) ?? oldest[0];
}

// What the end of a clip offers, by where the learner came from: from To review
// the next due clip not finished today, and otherwise the next of the topic or
// of the level. Undefined when that is nothing but the clip just finished.
export function nextAfter(
  clips: readonly Clip[],
  rows: readonly Row[],
  finished: FinishedClips,
  justDone: string,
  from: Origin,
  stored: ReadonlySet<string> | null,
  now: Date,
): Clip | undefined {
  const items = byKey(rows);
  const due =
    from.review &&
    clipsToReview(clips, items, now).find(
      (clip) =>
        clip.id !== justDone &&
        onDevice(stored, clip) &&
        !sameDay(finishedAt(clip.id, items, finished), now),
    );
  const next =
    due ||
    nextClip(
      clips,
      rows,
      finished,
      { topic: from.topic, stored, justDone },
      now,
    );
  return next?.id === justDone ? undefined : next;
}

// How many clips ahead, and how many due ones, are fetched for no connection.
const FETCHED_AHEAD = 5;

// The recordings to have on the device: of the clips the rule would give one
// after another, and of those that have waited longest for review.
export function aheadOf(
  clips: readonly Clip[],
  rows: readonly Row[],
  finished: FinishedClips,
  now: Date,
): string[] {
  const upcoming: Clip[] = [];
  const heard = [...rows];
  while (upcoming.length < FETCHED_AHEAD) {
    const justDone = upcoming.at(-1)?.id;
    const clip = nextClip(
      clips,
      heard,
      finished,
      { stored: null, justDone },
      now,
    );
    if (!clip || upcoming.includes(clip)) break;
    upcoming.push(clip);
    heard.push({
      itemKey: clip.id,
      lastReviewedAt: now.toISOString(),
      lastRating: null,
      dueAt: null,
    });
  }
  const due = clipsToReview(clips, byKey(rows), now).slice(0, FETCHED_AHEAD);
  return recordingsOf([...new Set([...upcoming, ...due])]);
}

// How long ago a clip was heard, in the learner's calendar days.
export function ago(at: number, now: Date): string {
  const days = Math.max(0, -daysUntil(new Date(at).toISOString(), now));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${String(days)} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks <= 8) return `${String(weeks)} weeks ago`;
  return `${plural(Math.floor(days / 30), "month")} ago`;
}

// Why a clip is the one offered.
export function reasonOf(
  clip: Clip,
  clips: readonly Clip[],
  rows: readonly Row[],
  finished: FinishedClips,
  now: Date,
): string {
  const items = byKey(rows);
  if (!items.has(clip.id))
    return clips.some((other) => items.has(other.id)) ? "New" : "First clip";
  if (isMissed(clip.id, items, finished)) return "You missed some";
  return `Heard ${ago(finishedAt(clip.id, items, finished), now)}`;
}
