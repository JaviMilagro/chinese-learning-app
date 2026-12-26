// The clips of a level and what the hub says of each (docs/listening.md §3, §4).

import content from "../../../../data/content/listening/clips.json";
import type { ReviewItem } from "../../data/functions";
import type { ClipDocument } from "../../lib/content-types";
import { isDue, status } from "../../lib/srs";

export type Clip = ClipDocument;

// The file's schema is checked in CI (scripts/content_check.py).
const CLIPS = content as unknown as readonly Clip[];

export const clipsOfLevel = (level: number) =>
  CLIPS.filter((clip) => clip.level === level);

// The words of a clip type: on a card, in the row of filters and over the list.
export const TYPES: Record<
  Clip["type"],
  { one: string; filter: string; heading: string }
> = {
  phrases: {
    one: "Phrases",
    filter: "Phrases & Qs",
    heading: "Phrases & questions",
  },
  dialogue: { one: "Dialogue", filter: "Dialogues", heading: "Dialogues" },
  monologue: { one: "Monologue", filter: "Monologues", heading: "Monologues" },
  interview: { one: "Interview", filter: "Interviews", heading: "Interviews" },
  lecture: { one: "Lecture", filter: "Lectures", heading: "Lectures" },
  debate: { one: "Debate", filter: "Debates", heading: "Debates" },
};

// Only the types that some clip has, so that no filter is empty.
export const typesOf = (clips: readonly Clip[]) =>
  (Object.keys(TYPES) as Clip["type"][]).filter((type) =>
    clips.some((clip) => clip.type === type),
  );

export const clipById = (id: string | null) =>
  CLIPS.find((clip) => clip.id === id);

export const seconds = (clip: Clip) => clip.lines.at(-1)?.endSec ?? 0;

// A clip with no row has not been completed (docs/listening.md §4.4).
export function clipStatus(item: ReviewItem | undefined, now: Date) {
  return item?.startedAt ? status(item, now) : null;
}

// The clips that are due, the one that has waited longest first
// (docs/listening.md §3). A clip missed today is due tomorrow.
export function clipsToReview(
  clips: readonly Clip[],
  items: ReadonlyMap<string, ReviewItem>,
  now: Date,
): readonly Clip[] {
  const due = clips.flatMap((clip) => {
    const dueAt = items.get(clip.id)?.dueAt ?? null;
    return dueAt !== null && isDue(dueAt, now)
      ? [{ clip, at: Date.parse(dueAt) }]
      : [];
  });
  return due.toSorted((a, b) => a.at - b.at).map(({ clip }) => clip);
}

// The lines a question's answer rests on.
const evidenceLines = (clip: Clip, question: Clip["questions"][number]) =>
  clip.lines.filter(({ id }) => question.evidenceLineIds.includes(id));

// What an answer quotes: the marked words where one line holds them, else the
// lines it rests on.
export function evidenceOf(clip: Clip, question: Clip["questions"][number]) {
  const lines = evidenceLines(clip, question);
  const [from, to] = question.evidenceRange ?? [];
  const [only] = lines;
  if (lines.length === 1 && only && from !== undefined)
    return {
      zh: only.zh.slice(from, to),
      pinyin: question.evidenceQuotePy ?? only.pinyin,
    };
  return {
    zh: lines.map((line) => line.zh).join(" / "),
    pinyin: lines.map((line) => line.pinyin).join(" / "),
  };
}

// Where a missed question marks the transcript: the line that holds the marked
// words, by their pinyin, or else every line it rests on.
export function markedLines(clip: Clip, question: Clip["questions"][number]) {
  const lines = evidenceLines(clip, question);
  // The quote may close a sentence that the line goes on with.
  const quote = question.evidenceQuotePy?.toLowerCase().replace(/[.!?]$/, "");
  const holds = lines.find(
    (line) => quote && line.pinyin.toLowerCase().includes(quote),
  );
  return (holds ? [holds] : lines).map(({ id }) => id);
}

// Every recording of these clips that the screens play.
export const recordingsOf = (clips: readonly Clip[]) =>
  clips.flatMap((clip) => [
    clip.audio.full,
    ...Object.values(clip.audio.lines),
    ...clip.questions.map((question) => question.spoken?.src ?? null),
  ]);

export const clipAddress = (id: string) =>
  `/listening/clip?${String(new URLSearchParams({ clip: id }))}`;
