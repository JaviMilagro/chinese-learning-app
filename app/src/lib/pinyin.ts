// Search over hanzi, pinyin and English.

export interface SearchableWord {
  word: string;
  pinyin: string;
  meanings: readonly string[];
}

// Macron, acute, caron and grave. The diaeresis of ü is not a tone and stays.
const TONE_MARKS = /[\u0300\u0301\u0304\u030c]/g;
const SEPARATORS = /[\s'’·/-]/g;

export function toneless(pinyin: string): string {
  return pinyin.normalize("NFD").replace(TONE_MARKS, "").normalize("NFC");
}

const compact = (pinyin: string) =>
  toneless(pinyin.toLowerCase()).replace(SEPARATORS, "");

// The forms a learner may type for a word's pinyin: ü as v and as u.
export function searchKey(word: Pick<SearchableWord, "pinyin">): string[] {
  const key = compact(word.pinyin);
  return [...new Set([key.replaceAll("ü", "v"), key.replaceAll("ü", "u")])];
}

// An empty query matches every word. Tones in the query are ignored.
export function matches(query: string, word: SearchableWord): boolean {
  const text = query.trim().toLowerCase();
  if (text === "") return true;
  if (word.word.toLowerCase().includes(text)) return true;
  if (word.meanings.some((m) => m.toLowerCase().includes(text))) return true;
  const typed = compact(text).replaceAll("ü", "v");
  return typed !== "" && searchKey(word).some((key) => key.includes(typed));
}
