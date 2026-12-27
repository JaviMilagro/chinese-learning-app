// What typing a syllable offers in computer delivery (docs/test-me.md §3.2):
// the characters of HSK 1 to 3 read that way, in the same order each time.

import data from "../../../../data/hsk/2025/characters.json";
import { searchKey, toneless } from "../../lib/pinyin";

const known = data
  .filter((one) => one.level <= 3)
  .map((one) => ({
    char: one.char,
    level: one.level,
    keys: one.readings.flatMap(searchKey),
  }))
  .sort((a, b) => a.level - b.level || a.char.localeCompare(b.char, "zh-CN"));

// Tones may be left out, or typed as marks or numbers.
export function candidatesFor(typed: string): string[] {
  const key = toneless(typed.toLowerCase()).replace(/[\s0-5]/g, "");
  return known.filter((one) => one.keys.includes(key)).map((one) => one.char);
}
