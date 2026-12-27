// What typing a syllable offers in computer delivery (docs/test-me.md §3.2):
// the characters of HSK 1 to 3 read that way, the lower level first, in the
// same order each time.
//
// Many have no reading of their own in the syllabus's list. One is taken from
// what Writing teaches, and failing that from how it is said in an example word.

import data from "../../../../data/hsk/2025/characters.json";
import hsk2 from "../../../../data/content/characters/hsk2.json";
import hsk3 from "../../../../data/content/characters/hsk3.json";
import { searchKey, typedPinyin } from "../../lib/pinyin";

// The ways a printed reading may be typed; "shéi/shuí" is two readings.
const keysOf = (pinyin: string) =>
  pinyin.split("/").flatMap((one) => searchKey({ pinyin: one }));

const taught = new Map(
  [...hsk2, ...hsk3].map((one) => [one.char, one.pinyin] as const),
);
const own = new Map(
  data.map((one) => {
    const printed = one.readings.map((reading) => reading.pinyin);
    const also = taught.get(one.char);
    if (also) printed.push(also);
    return [one.char, new Set(printed.flatMap(keysOf))] as const;
  }),
);
// Every syllable a character has a reading of, the longest first, so that
// "xian" is tried before "xi".
const syllables = [...new Set([...own.values()].flatMap((keys) => [...keys]))]
  .filter((key) => key !== "")
  .sort((a, b) => b.length - a.length);

// The word's pinyin cut into a syllable for each character, each one of what
// `may` says it can be.
function spell(
  rest: string,
  may: ((from: string) => Iterable<string>)[],
): string[] | undefined {
  const [first, ...others] = may;
  if (!first) return rest === "" ? [] : undefined;
  for (const one of first(rest)) {
    if (!rest.startsWith(one)) continue;
    const after = spell(rest.slice(one.length), others);
    if (after) return [one, ...after];
  }
  return undefined;
}

const words = data
  .flatMap((one) => one.examples)
  .map(({ word, pinyin }) => ({
    chars: Array.from(word),
    said: typedPinyin(pinyin),
  }));
const heard = new Map<string, Set<string>>();
const readingsOf = (char: string) => {
  const printed = own.get(char);
  return printed?.size ? printed : heard.get(char);
};
function hear(char: string, key: string | undefined) {
  if (!key || own.get(char)?.size) return;
  const keys = heard.get(char) ?? new Set();
  heard.set(char, keys.add(key).add(key.replaceAll("v", "u")));
}
const anyStart = (rest: string) =>
  Array.from(rest, (_, at) => rest.slice(0, at + 1));

// Where the other characters of a word are known, what they leave is how the
// one with no reading is said, as "zen" in 怎么. A character learned so helps
// with the next word, so this goes round more than once.
for (let round = 0; round < 3; round++)
  for (const { chars, said } of words)
    chars.forEach((char, at) => {
      if (own.get(char)?.size) return;
      const others = chars.map((one) => readingsOf(one));
      if (others.some((keys, i) => i !== at && !keys)) return;
      const may = others.map(
        (keys, i) => (rest: string) =>
          i === at ? anyStart(rest) : (keys ?? []),
      );
      hear(char, spell(said, may)?.[at]);
    });
// The rest stand only beside each other: cut by the syllables there are.
for (const { chars, said } of words.filter(({ chars }) =>
  chars.some((char) => !readingsOf(char)),
)) {
  const may = chars.map((char) => () => readingsOf(char) ?? syllables);
  spell(said, may)?.forEach((key, at) => {
    hear(chars[at] as string, key);
  });
}

const known = data
  .filter((one) => one.level <= 3)
  .map(({ char, level }) => ({
    char,
    level,
    keys: readingsOf(char) ?? new Set<string>(),
  }))
  .sort((a, b) => a.level - b.level || a.char.localeCompare(b.char, "zh-CN"));

export function candidatesFor(typed: string): string[] {
  const key = typedPinyin(typed);
  return known.filter((one) => one.keys.has(key)).map((one) => one.char);
}
