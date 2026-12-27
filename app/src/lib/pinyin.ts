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
export const NOTES = /\[[^\]]*\]/g;
const BETWEEN_HANZI = /(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu;
// Punctuation and spaces around what was typed, as in "朋友。" or "hello!". An
// apostrophe or hyphen in front is left for MARKS_IN_FRONT to judge.
const EDGES = /^(?:(?!['-])[^\p{L}\p{M}\p{N}])+|[^\p{L}\p{M}\p{N}]+$/gu;
// A query in single quotes is what stands between them.
const QUOTED = /^'(.*)'$/;
// Only so much of a query is read: a pasted page would freeze the screen.
const QUERY_LENGTH = 100;
// The marks in front that mean nothing, as in "- péngyou" or "‘朋友’". Those of
// an ending as the meanings write one, "'s" or "-ing", are part of what is
// asked for. `'s` is the only apostrophe ending: that list is closed.
const MARKS_IN_FRONT =
  /^[^\p{L}\p{M}\p{N}]*?(?=(?:'s|-(?:able|al|ary|ation|ed|er|est|fold|ful|gate|ian|ing|ism|ist|ity|ization|ize|less|ly|ness|ology|oriented|th|tion))$|[\p{L}\p{M}\p{N}])/u;
// The 3 of "ni3": a tone written as a number, 0 or 5 for the neutral one.
const TONE_NUMBERS = /(?<=[a-zü])[0-5]/g;

// Each word is folded once, not on every key press.
const searchable = new WeakMap<SearchableWord, ReturnType<typeof index>>();
const index = (word: SearchableWord) => {
  const english = [...word.meanings, word.gloss ?? ""].map((m) =>
    fold(m.replace(NOTES, "")),
  );
  return {
    hanzi: fold(word.word),
    english,
    senses: english.flatMap(senses),
    keys: searchKey(word),
  };
};

// "he, him" is the senses "he" and "him"; "to go" is also "go". Notes such as
// "(measure word)" are not part of a sense.
const senses = (meaning: string) =>
  meaning
    .replace(/\([^)]*\)/g, "")
    .split(/[,;/]/)
    .map((part) => bare(trimmed(part)));
// A query and a sense lose the same signs around them, so that "etc." is the
// whole of "etc.".
const trimmed = (text: string) =>
  text.replace(EDGES, "").replace(MARKS_IN_FRONT, "");
const bare = (sense: string) => sense.replace(/^to /, "");

function indexed(word: SearchableWord) {
  let found = searchable.get(word);
  if (!found) searchable.set(word, (found = index(word)));
  return found;
}

// What was typed, as the search and its ranking both read it. `pinyin` is
// empty when the query cannot be pinyin.
function readQuery(query: string) {
  const start = query.trim().slice(0, QUERY_LENGTH);
  const typed = fold(start).trim().replace(QUOTED, "$1");
  const text = trimmed(typed).replace(BETWEEN_HANZI, "");
  // No pinyin begins with a mark.
  const pinyin = /^['-]/.test(text)
    ? ""
    : compact(text).replace(TONE_NUMBERS, "").replaceAll("ü", "v");
  // A mark that is no letter, as in "❤️", is nothing to look for.
  return { text, pinyin, empty: !/[\p{L}\p{N}]/u.test(text) };
}

// Typed pinyin as searchKey writes it: no tones, marked or numbered, no spaces
// or punctuation, full-width letters as plain ones and ü as v. Empty when what
// was typed cannot be pinyin.
export const typedPinyin = (text: string) => readQuery(text).pinyin;

// A query with no letter, digit or hanzi counts as empty, and an empty query
// matches every word. Tones in the query are ignored, as marks or as numbers.
export function matches(query: string, word: SearchableWord): boolean {
  const { text, pinyin, empty } = readQuery(query);
  if (empty) return true;
  const { hanzi, english, keys } = indexed(word);
  if (hanzi.includes(text)) return true;
  if (english.some((m) => m.includes(text))) return true;
  return pinyin !== "" && keys.some((key) => key.includes(pinyin));
}

// How well a word that matches the query does so, the best lowest: 0 the hanzi
// or a whole sense; 1 the whole pinyin; 2 the start of the hanzi or of the
// pinyin, or a whole word of a meaning; 3 anywhere inside. An empty query ranks
// every word alike.
export function ranking(query: string): (word: SearchableWord) => number {
  const { text, pinyin, empty } = readQuery(query);
  if (empty) return () => 0;
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const whole = new RegExp(`(^|[^a-z])${escaped}($|[^a-z])`);
  return (word) => {
    const { hanzi, english, senses, keys } = indexed(word);
    if (hanzi === text || senses.includes(bare(text))) return 0;
    if (keys.includes(pinyin)) return 1;
    const begins =
      hanzi.startsWith(text) ||
      (pinyin !== "" && keys.some((key) => key.startsWith(pinyin)));
    return begins || english.some((m) => whole.test(m)) ? 2 : 3;
  };
}

// The words that match, the best matches first. Equals keep the order they came
// in.
export function search<T extends SearchableWord>(
  words: readonly T[],
  query: string,
): T[] {
  const rank = ranking(query);
  return words
    .filter((word) => matches(query, word))
    .map((word) => [word, rank(word)] as const)
    .toSorted(([, a], [, b]) => a - b)
    .map(([word]) => word);
}

// Whether a text holds Chinese characters, to be marked and drawn as such.
export const hasHanzi = (text: string) => /\p{Script=Han}/u.test(text);

// The pinyin of a mock question's recordings, one string for each. With two, the
// second's is what starts at "Wèn: " (docs/contracts/content.md); without that
// part all of it is the first's.
export const pinyinByRecording = (
  pinyin: string | null,
  recordings: number,
): readonly (string | null | undefined)[] =>
  recordings > 1 ? (pinyin?.split(/\s*(?=Wèn: )/) ?? []) : [pinyin];
