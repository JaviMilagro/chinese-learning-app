// Colour tokens and the rules that colour a rating, a status or a score.

import { passes } from "./levels";
import type { Rating, Status } from "./srs";

export const colors = {
  text: "#2A2640",
  secondaryText: "#6B6680",
  page: "#F6F5FB",
} as const;

// docs/agent-brief.md: each section keeps the colour of its Home tile, with a
// darker one for text. A hex that also appears in a score tone below is a
// separate decision: changing one does not change the other.
export const sections = {
  writing: {
    accent: "#6A5AE0",
    text: "#5B4FD9",
    gradient: ["#F4F0FF", "#E4DCFF"],
  },
  vocabulary: {
    accent: "#2F7CC4",
    text: "#1E5C99",
    gradient: ["#EAF6FF", "#CFE6FA"],
  },
  listening: {
    accent: "#1F9E80",
    text: "#146E58",
    gradient: ["#EFFBF6", "#CFF3E6"],
  },
  testme: {
    accent: "#E07A4B",
    text: "#A8451B",
    gradient: ["#FFF2EA", "#FFD9C6"],
  },
} as const;

export interface Tone {
  background: string;
  border: string;
  text: string;
}

const red = { background: "#FBE5E3", border: "#F0B9B5", text: "#9E252C" };
const amber = { background: "#FFF3DF", border: "#F0CE91", text: "#8A4C08" };
const green = { background: "#E6F6EE", border: "#9FD8BC", text: "#156642" };
const blue = { background: "#E6F3FF", border: "#A5CEF5", text: "#185087" };
const neutral = { background: "#F3EFF7", border: "#8E88A8", text: "#57526B" };

export const ratingTone: Record<Rating, Tone> = {
  again: red,
  hard: amber,
  good: green,
  easy: blue,
};

// docs/vocabulary.md, Status enum & shared tones.
export const statusTone: Record<Status, Tone> = {
  new: neutral,
  learning: blue,
  due: amber,
  mistake: red,
  mastered: green,
};

export interface ScoreTone {
  bar: string;
  background: string;
  text: string;
}

const passed: ScoreTone = {
  bar: "#2FA36B",
  background: "#E3F4EB",
  text: "#1F7A55",
};
const below: ScoreTone = {
  bar: "#E07A4B",
  background: "#FFF0E6",
  text: "#A8451B",
};
const unmarked: ScoreTone = {
  bar: neutral.border,
  background: neutral.background,
  text: neutral.text,
};

// For section scores and their bars only, with the rounded percentage, against
// the level's pass line as a ratio (0.6). An exam total uses resultTone: 179 of
// 300 rounds to 60% and still fails.
export function scoreTone(
  percent: number,
  exam: { passRatio: number | null },
): ScoreTone {
  if (exam.passRatio === null) return unmarked;
  return percent >= Math.round(exam.passRatio * 100) ? passed : below;
}

// A pass verdict follows the exact score, not the rounded percentage.
export function verdictTone(hasPassed: boolean): ScoreTone {
  return hasPassed ? passed : below;
}

// A result badge: neutral when the level has no pass line.
export function resultTone(
  exam: { passScore: number | null },
  total: number,
): ScoreTone {
  const passed = passes(exam, total);
  return passed === null ? unmarked : verdictTone(passed);
}
