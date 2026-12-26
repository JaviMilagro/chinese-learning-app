import data from "../../../data/hsk/2025/characters.json";

export interface WritingCharacter {
  char: string;
  // The handwriting level. HSK 1 and 2 share the list at level 2.
  level: number;
  strokeCount: number;
}

// The characters to write by hand: those with a handwriting level.
// Marked pure, so that importing only countHanzi does not ship the data.
export const characters: readonly WritingCharacter[] =
  /* @__PURE__ */ data.flatMap((c) =>
    c.handwriteLevel === null
      ? []
      : [{ char: c.char, level: c.handwriteLevel, strokeCount: c.strokes }],
  );

// The handwriting level of the list that `level` practises (docs/writing.md §3):
// HSK 1 shares the one of HSK 2.
export const listOf = (level: number) => (level === 1 ? 2 : level);

export function charactersByLevel(level: number): WritingCharacter[] {
  return characters.filter((c) => c.level === listOf(level));
}

// The one definition of "a hanzi" for every length rule: the range that
// scripts/build_hsk.py uses (CJK Extension A to the basic block).
export function countHanzi(text: string): number {
  return text.match(/[\u3400-\u9fff]/g)?.length ?? 0;
}
