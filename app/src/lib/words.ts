// The word lists. Each level is a file of its own, loaded when it is first
// asked for, so the first screen carries none of them.

import { CONTENT_MAX_LEVEL } from "./config";
import type { WordCard } from "./content-types";

// Every caller shares the same objects, so none may change them.
type Frozen<T> = T extends object
  ? { readonly [K in keyof T]: Frozen<T[K]> }
  : T;

export type Card = Frozen<WordCard>;

// A word as the next-level preview shows it. One with a card has its id.
export type PreviewWord = Frozen<
  Pick<WordCard, "word" | "pinyin" | "meanings"> & {
    level: number;
    id?: string;
  }
>;

const CARDS = import.meta.glob<readonly Card[]>(
  "../../../data/content/words/hsk*.json",
  { import: "default" },
);
// The syllabus lists of the levels without content: the app has no other words
// for them.
const SYLLABUS = import.meta.glob<readonly PreviewWord[]>(
  "../../../data/hsk/2025/hsk{4,5,6,7-9}.json",
  { import: "default" },
);

const noWords = (level: number) =>
  Promise.reject(new Error(`No words for HSK level ${String(level)}`));

function load<T>(
  files: Record<string, () => Promise<T>>,
  level: number,
): Promise<T> {
  // The top level is the one file for HSK 7 to 9.
  const name = `/hsk${level === 7 ? "7-9" : String(level)}.json`;
  const file = Object.entries(files).find(([path]) => path.endsWith(name));
  return file ? file[1]() : noWords(level);
}

// A later sense is the same word (站|zhàn@3 is 站|zhàn): the id without it.
export const wordKey = (id: string): string => id.replace(/@.*/, "");

// The cards of one level, in no promised order: `rank` gives the order of
// introduction. A level without content is an error.

export const wordsOfLevel = (level: number): Promise<readonly Card[]> =>
  level > CONTENT_MAX_LEVEL ? noWords(level) : load(CARDS, level);

// The card with this id in the list of `level`, which is the level a saved row
// or a later sense (站|zhàn@3) carries. Null for a saved word that has no card:
// its row holds a snapshot to show instead.
export async function findWord(
  id: string,
  level: number,
): Promise<Card | null> {
  if (level > CONTENT_MAX_LEVEL) return null;
  const cards = await wordsOfLevel(level);
  return cards.find((card) => card.id === id) ?? null;
}

// Ids of words that are never offered as each other's wrong option
// (docs/contracts/content.md).
export const synonymGroups = (): Promise<readonly (readonly string[])[]> =>
  import("../../../data/content/words/synonyms.json").then(
    (file) => file.default,
  );

// A level with content is previewed from the words the app already ships, in
// their order of introduction.
export const previewWords = async (
  level: number,
): Promise<readonly PreviewWord[]> =>
  level > CONTENT_MAX_LEVEL
    ? load(SYLLABUS, level)
    : (await wordsOfLevel(level)).toSorted((a, b) => a.rank - b.rank);
