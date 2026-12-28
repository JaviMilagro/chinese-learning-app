// A line of 小雅's may hold its English in brackets (Guided), at its end or
// after each sentence. The screen shows the two apart, and pinyin is asked for
// the Chinese alone (docs/talk-to-me.md §7.2). One rule for both, and none for
// what the learner says.

import { hasHanzi } from "../../lib/pinyin";
import type { Turn } from "./agent";

const count = (text: string, letters: RegExp) =>
  text.match(letters)?.length ?? 0;

// Mostly English, which may hold the learner's name in Chinese. A word of the
// line itself, as in 唱歌（KTV）, is not.
const isEnglish = (inside: string) =>
  count(inside, /[A-Za-z]/g) > count(inside, /\p{Script=Han}/gu) &&
  !/^[A-Z0-9]+$/.test(inside);

export function splitLine(line: string): { zh: string; english?: string } {
  let zh = "";
  const english: string[] = [];
  // Up to where the line has been taken into `zh` or `english`.
  let taken = 0;
  let depth = 0;
  let from = 0;
  const take = (to: number, after: number) => {
    const inside = line.slice(from + 1, to).trim();
    if (!isEnglish(inside)) return;
    zh += line.slice(taken, from).trimEnd();
    english.push(inside);
    let rest = line.slice(after).trimStart();
    // One end of a sentence is enough: 吗？(Tea?)。
    if (/[。！？.!?]$/.test(zh)) rest = rest.replace(/^[。.]+/, "");
    taken = line.length - rest.length;
  };
  // Each bracket that is inside no other.
  for (let at = 0; at < line.length; at++) {
    if ("(（".includes(line.charAt(at))) {
      if (depth++ === 0) from = at;
    } else if (")）".includes(line.charAt(at)) && depth > 0) {
      if (--depth === 0) take(at, at + 1);
    }
  }
  // One never closed runs to the end of the line.
  if (depth > 0) take(line.length, line.length);
  zh = (zh + line.slice(taken)).trimEnd();
  return english.length > 0 && hasHanzi(zh)
    ? { zh, english: english.join(" ") }
    : { zh: line };
}

export const splitTurn = ({ speaker, zh }: Pick<Turn, "speaker" | "zh">) =>
  speaker === "agent" ? splitLine(zh) : { zh };
