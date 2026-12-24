// The word lists. Each level is a file of its own, loaded when it is first
// asked for, so the first screen carries none of them.

import { CONTENT_MAX_LEVEL } from "./config";
import type { WordCard } from "./content-types";

// The syllabus list of a level, as the next-level preview shows it.
export type PreviewWord = Pick<WordCard, "word" | "pinyin" | "meanings"> & {
  level: number;
};

const CARDS = import.meta.glob<WordCard[]>(
  "../../../data/content/words/hsk*.json",
  { import: "default" },
);
const SYLLABUS = import.meta.glob<PreviewWord[]>(
  "../../../data/hsk/2025/hsk*.json",
  { import: "default" },
);

// The top level is the one file for HSK 7 to 9.
const fileOf = (level: number) => `hsk${level === 7 ? "7-9" : String(level)}`;

function load<T>(
  files: Record<string, () => Promise<T>>,
  folder: string,
  level: number,
): Promise<T> {
  const file = files[`../../../data/${folder}/${fileOf(level)}.json`];
  if (!file)
    return Promise.reject(
      new Error(`No words for HSK level ${String(level)} in ${folder}`),
    );
  return file();
}

// The cards of one level, in no promised order: `rank` gives the order of
// introduction. A level without content is an error.
export const wordsOfLevel = (level: number): Promise<readonly WordCard[]> =>
  load(CARDS, "content/words", level);

// The card with this id in the list of `level`, which is the level a saved row
// or a later sense (站|zhàn@3) carries. Null for a saved word that has no card:
// its row holds a snapshot to show instead.
export async function findWord(
  id: string,
  level: number,
): Promise<WordCard | null> {
  if (level > CONTENT_MAX_LEVEL) return null;
  const cards = await wordsOfLevel(level);
  return cards.find((card) => card.id === id) ?? null;
}

export const previewWords = (level: number): Promise<readonly PreviewWord[]> =>
  load(SYLLABUS, "hsk/2025", level);
