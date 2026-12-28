// A line of 小雅's may end in its English in brackets (Guided). The screen shows
// the two apart, and pinyin is asked for the Chinese alone (docs/talk-to-me.md
// §7.2). One rule for both.

import { hasHanzi } from "../../lib/pinyin";

const count = (text: string, letters: RegExp) =>
  text.match(letters)?.length ?? 0;

export function splitLine(line: string): { zh: string; english?: string } {
  const text = line.trimEnd();
  // The last bracket that is inside no other: where it opens, and where it is
  // closed, if it ever is.
  let depth = 0;
  let from = -1;
  let to = -1;
  for (let at = 0; at < text.length; at++) {
    if ("(（".includes(text.charAt(at))) {
      if (depth++ === 0) from = at;
    } else if (")）".includes(text.charAt(at)) && depth > 0) {
      if (--depth === 0) to = at;
    }
  }
  const whole = { zh: line };
  // One that is closed has to end the line. One never closed runs to its end.
  if (from < 0 || (depth === 0 && to !== text.length - 1)) return whole;
  const zh = text.slice(0, from).trimEnd();
  const english = text.slice(from + 1, depth === 0 ? -1 : undefined).trim();
  // Mostly English, which may hold the learner's name in Chinese. A word of
  // the line itself, as in 唱歌（KTV）, stays where it is.
  const latin = count(english, /[A-Za-z]/g);
  if (
    latin <= count(english, /\p{Script=Han}/gu) ||
    /^[A-Z0-9]+$/.test(english)
  )
    return whole;
  return hasHanzi(zh) ? { zh, english } : whole;
}
