// A line of English with Chinese in it, such as a grammar pattern "很 +
// adjective (hěn + adj.)", with its Chinese and pinyin marked for a screen
// reader.

import type { ReactNode } from "react";

// A run of Chinese with its punctuation, or what stands in brackets.
const PARTS = /(\p{Script=Han}[\p{Script=Han}…，]*|……|[(（][^()（）]*[)）])/u;
// What may stand between Chinese and the bracket with its pinyin.
const BETWEEN = /^[，。、！？；：…·《》"'”’」』]*\s*$/u;
// The English that names a slot, which is not pinyin.
const SLOTS =
  /(\b(?:adj\.|adjective|verb|noun|number|direction|place|A|B)(?!\p{L}))/u;

const pinyin = (text: string): ReactNode =>
  text.split(SLOTS).map((part, i) =>
    i % 2 === 1 || !/\p{L}/u.test(part) ? (
      part
    ) : (
      <span key={i} lang="zh-Latn">
        {part}
      </span>
    ),
  );

export function Pattern({
  text,
  prose = false,
}: {
  text: string;
  // A sentence of English, where brackets may hold English too: only those
  // after Chinese are pinyin.
  prose?: boolean;
}) {
  const parts = text.split(PARTS);
  const afterChinese = (i: number) =>
    /^\p{Script=Han}/u.test(parts[i - 2] ?? "") &&
    BETWEEN.test(parts[i - 1] ?? "");
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    // Brackets with Chinese in them, as in 没（有）, are Chinese and no pinyin.
    const bracket = /^[(（]/u.test(part) && !/\p{Script=Han}/u.test(part);
    if (bracket && prose && !afterChinese(i)) return part;
    return (
      <span key={i} lang={bracket ? undefined : "zh-CN"}>
        {bracket ? pinyin(part) : part}
      </span>
    );
  });
}
