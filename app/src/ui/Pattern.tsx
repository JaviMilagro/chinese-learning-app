// A line of English with Chinese in it, such as a grammar pattern "很 +
// adjective (hěn + adj.)", with its Chinese and pinyin marked for a screen
// reader.

import type { ReactNode } from "react";

// A run of Chinese with its punctuation, or what stands in brackets.
const PARTS = /(\p{Script=Han}[\p{Script=Han}…，]*|……|\([^)]*\))/u;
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

export const Pattern = ({ text }: { text: string }) =>
  text.split(PARTS).map((part, i) =>
    i % 2 === 0 ? (
      part
    ) : (
      <span key={i} lang={part.startsWith("(") ? undefined : "zh-CN"}>
        {part.startsWith("(") ? pinyin(part) : part}
      </span>
    ),
  );
