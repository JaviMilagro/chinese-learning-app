// Which words sound or look alike, for the wrong choices of the games
// (docs/vocabulary.md 5.7).

// What is read of a word card.
export interface Written {
  word: string;
  pinyin: string;
}

interface Syllable {
  // Without its tone.
  base: string;
  // 1 to 4, or 0 for the neutral one.
  tone: number;
}

// Macron, acute, caron and grave, in the order of the tones.
const MARKS = ["\u0304", "\u0301", "\u030c", "\u0300"];
const SYLLABLE =
  /(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:(?:iang|iong|uang|ang|eng|ing|ong|ian|uan|üan|an|en|in|un|ün)(?![aeiouü])|iao|uai|ai|ei|ao|ou|ia|ie|iu|ua|uo|ui|üe|ue|er|a|o|e|i|u|ü)(?:r(?![aeiouü]))?/g;

// The syllables of a card's pinyin, each with its tone as it is said: a third
// tone before a third is a second.
function syllables(pinyin: string): Syllable[] {
  // The pinyin without its marks, and the tone over each of its letters. The
  // two dots of ü stay with their u.
  let base = "";
  const marked = new Map<number, number>();
  for (const char of pinyin.toLowerCase().normalize("NFD")) {
    const tone = MARKS.indexOf(char) + 1;
    if (tone) marked.set(base.length - 1, tone);
    else base = (base + char).normalize("NFC");
  }
  const written = [...base.matchAll(SYLLABLE)].map((match) => {
    let tone = 0;
    for (let i = match.index; i < match.index + match[0].length; i++)
      tone ||= marked.get(i) ?? 0;
    return { base: match[0], tone };
  });
  return written.map((syllable, i) =>
    syllable.tone === 3 && written[i + 1]?.tone === 3
      ? { ...syllable, tone: 2 }
      : syllable,
  );
}

const read = new Map<string, readonly Syllable[]>();
function heard(pinyin: string) {
  let found = read.get(pinyin);
  // Of two readings parted by a slash, the first counts.
  if (!found) read.set(pinyin, (found = syllables(pinyin.replace(/\/.*/, ""))));
  return found;
}

const INITIAL = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(.*)$/;
function parts(base: string) {
  const [, initial = "", final = ""] = INITIAL.exec(base) as RegExpExecArray;
  // After j, q, x and y a written u is a ü.
  return [
    initial,
    /^[jqxy]$/.test(initial) ? final.replace(/^u/, "ü") : final,
  ] as const;
}

const pairSet = (list: string) =>
  new Set(
    list.split(" ").flatMap((pair) => {
      const [a, b] = pair.split("/") as [string, string];
      return [`${a} ${b}`, `${b} ${a}`];
    }),
  );
// Beginnings and endings that an ear may confuse.
const INITIALS = pairSet(
  "z/zh c/ch s/sh n/l j/zh q/ch x/sh j/q b/p d/t g/k r/l f/h",
);
const FINALS = pairSet(
  "an/ang en/eng in/ing ian/iang uan/uang ou/uo u/ü e/er ie/üe un/ong",
);

// Two syllables that are not the same and may be taken for each other: in tone
// only, or in one of the confusable beginnings or endings.
function near(a: Syllable, b: Syllable) {
  if (a.base === b.base) return true;
  const [initialA, finalA] = parts(a.base);
  const [initialB, finalB] = parts(b.base);
  return (
    (finalA === finalB && INITIALS.has(`${initialA} ${initialB}`)) ||
    (initialA === initialB && FINALS.has(`${finalA} ${finalB}`))
  );
}

// Two words of as many syllables that sound alike: one syllable differs, and
// is near the other's, or the words have a second syllable they share.
export function soundAlike(a: Written, b: Written): boolean {
  if (a.word === b.word) return false;
  const [s, t] = [heard(a.pinyin), heard(b.pinyin)];
  if (s.length !== t.length) return false;
  const differ = s.flatMap((x, i) => {
    const y = t[i] as Syllable;
    return x.base === y.base && x.tone === y.tone ? [] : [[x, y] as const];
  });
  const [first] = differ;
  if (differ.length !== 1 || !first) return false;
  return s.length > 1 || near(...first);
}

// The characters that are taken for each other, as data/content/characters
// lists them.
export function lookalikeChars(
  groups: readonly (readonly string[])[],
): ReadonlyMap<string, ReadonlySet<string>> {
  const alike = new Map<string, Set<string>>();
  for (const group of groups)
    for (const a of group) {
      const own = alike.get(a) ?? new Set<string>();
      for (const b of group) if (b !== a) own.add(b);
      alike.set(a, own);
    }
  return alike;
}

// Two words of as many characters of which one differs. Words of one character
// only where the two are listed as alike.
export function lookAlike(
  a: Written,
  b: Written,
  chars: ReadonlyMap<string, ReadonlySet<string>>,
): boolean {
  const [x, y] = [Array.from(a.word), Array.from(b.word)];
  if (x.length !== y.length) return false;
  if (x.length === 1) return chars.get(a.word)?.has(b.word) ?? false;
  return x.filter((char, i) => char !== y[i]).length === 1;
}

// How many syllables a word is said in.
export const syllableCount = (word: Written) => heard(word.pinyin).length;

// Two words an ear cannot tell apart.
export function sameSound(a: Written, b: Written): boolean {
  const [s, t] = [heard(a.pinyin), heard(b.pinyin)];
  return (
    s.length === t.length &&
    s.every((x, i) => x.base === t[i]?.base && x.tone === t[i].tone)
  );
}

// Two words that differ in their tones and nothing else.
export function toneOnly(a: Written, b: Written): boolean {
  const [s, t] = [heard(a.pinyin), heard(b.pinyin)];
  return (
    !sameSound(a, b) &&
    s.length === t.length &&
    s.every((x, i) => x.base === t[i]?.base)
  );
}
