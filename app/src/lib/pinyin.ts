// Search over hanzi, pinyin and English.

export interface SearchableWord {
  word: string;
  pinyin: string;
  meanings: readonly string[];
  // The short English a card shows. The syllabus lists have none.
  gloss?: string;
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
// Punctuation and spaces around what was typed, as in "朋友。" or "hello!". An
// apostrophe or hyphen in front stays: it is what "'s" and "-ing" ask for. The
// look behind tries a run of punctuation at the end once, not from each of its
// characters.
const EDGES =
  /^(?:(?!['-])[^\p{L}\p{M}\p{N}])+|(?<![^\p{L}\p{M}\p{N}])[^\p{L}\p{M}\p{N}]+$/gu;
// The 3 of "ni3": a tone written as a number, 0 or 5 for the neutral one.
const TONE_NUMBERS = /(?<=[a-zü])[0-5]/g;

// Each word is folded once, not on every key press.
const searchable = new WeakMap<SearchableWord, ReturnType<typeof index>>();
const index = (word: SearchableWord) => ({
  hanzi: fold(word.word),
  english: [...word.meanings, word.gloss ?? ""].map((m) =>
    fold(m.replace(NOTES, "")),
  ),
  keys: searchKey(word),
});

// A query with no letter, digit or hanzi counts as empty, and an empty query
// matches every word. Tones in the query are ignored, as marks or as numbers.
export function matches(query: string, word: SearchableWord): boolean {
  const text = fold(query).replace(EDGES, "").replace(BETWEEN_HANZI, "");
  // A mark that is no letter, as in "❤️", is nothing to look for.
  if (!/[\p{L}\p{N}]/u.test(text)) return true;
  let found = searchable.get(word);
  if (!found) searchable.set(word, (found = index(word)));
  if (found.hanzi.includes(text)) return true;
  if (found.english.some((m) => m.includes(text))) return true;
  // No pinyin begins with a mark.
  if (/^['-]/.test(text)) return false;
  const typed = compact(text).replace(TONE_NUMBERS, "").replaceAll("ü", "v");
  return typed !== "" && found.keys.some((key) => key.includes(typed));
}
