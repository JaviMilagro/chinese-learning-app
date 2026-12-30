// The tiles the clips are sorted into (docs/listening.md §3). The table is
// data/listening-topics.json, which scripts/content_check.py holds every clip
// to.

import table from "../../../../data/listening-topics.json";
import type { Clip } from "./clips";

export const TOPICS = Object.entries(table).map(([name, topics]) => ({
  name,
  // In the address: "school-work".
  slug: name.toLowerCase().replace(/[^a-z]+/g, "-"),
  topics,
}));

export type Topic = (typeof TOPICS)[number];

// The tile of a clip, from its first topic, "Macro: Sub": the one that names
// the sub-topic, or else the one that names the macro.
export function topicOf(clip: Pick<Clip, "topics">): Topic {
  const [macro = "", sub = ""] = (clip.topics[0] ?? "").split(": ");
  const found =
    TOPICS.find(({ topics }) => topics.includes(sub)) ??
    TOPICS.find(({ topics }) => topics.includes(macro));
  if (!found) throw new Error(`no tile for ${String(clip.topics[0])}`);
  return found;
}
