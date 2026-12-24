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

// What a phone keyboard types is read as the data writes it: full-width letters
// and curly apostrophes.
const fold = (text: string) =>
  text.normalize("NFKC").replace(/[‘’]/g, "'").toLowerCase();

// Dictionary notes such as "[pi2 ge2]" are not searched.
const NOTES = /\[[^\]]*\]/g;
const BETWEEN_HANZI = /(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu;

// A query with no letter and no hanzi counts as empty, and an empty query
// matches every word. Tones in the query are ignored.
export function matches(query: string, word: SearchableWord): boolean {
  const text = fold(query).trim().replace(BETWEEN_HANZI, "");
  if (!/\p{L}/u.test(text)) return true;
  if (fold(word.word).includes(text)) return true;
  if (word.meanings.some((m) => fold(m.replace(NOTES, "")).includes(text)))
    return true;
  const typed = compact(text).replaceAll("ü", "v");
  return typed !== "" && searchKey(word).some((key) => key.includes(typed));
}
