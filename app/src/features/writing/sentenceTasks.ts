// Sentence practice (docs/writing.md §4): which tasks a session has, and what
// is checked of a sentence. Its grammar is not.

import tasks from "../../../../data/content/writing/sentences.json";
import { countHanzi } from "../../lib/characters";
import type { WritingSentenceTask } from "../../lib/content-types";
import { shuffled } from "../../lib/shuffle";

// The content check holds the file to the schema that the type comes from.
const all = tasks as readonly WritingSentenceTask[];
// As many as the exam's part.
export const SESSION = 5;

export const tasksOf = (level: number) =>
  all.filter((task) => task.level === level);

export const pickTasks = (level: number) =>
  shuffled(tasksOf(level), Math.random).slice(0, SESSION);

// docs/writing.md §3: the exam asks for sentences from HSK 3.
export const isOptional = (level: number) => level < 3;

// What ends a phrase: a word cannot reach across it.
const BREAK = /[\p{P}\n]/u;

// A word stands together, unless it may be split: a verb often is in use
// (搬了家, 拍了一张照), and then its characters need only stand in order, with at
// most four hanzi and no break between one and the next.
export function usesWord(text: string, word: string, split: boolean) {
  if (!split) return text.includes(word);
  const chars = Array.from(text);
  const near = (from: number, to: number) => {
    const between = chars.slice(from + 1, to).join("");
    return from < to && !BREAK.test(between) && countHanzi(between) <= 4;
  };
  const [first, ...rest] = Array.from(word);
  // Where the word, as far as it has been followed, can end in the text.
  let ends = chars.flatMap((char, i) => (char === first ? [i] : []));
  for (const next of rest)
    ends = chars.flatMap((char, i) =>
      char === next && ends.some((end) => near(end, i)) ? [i] : [],
    );
  return ends.length > 0;
}
