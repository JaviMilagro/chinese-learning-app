// Sentence practice (docs/writing.md §4): which tasks a session has, and what
// is checked of a sentence. Its grammar is not.

import tasks from "../../../../data/content/writing/sentences.json";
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

export const hanziIn = (text: string) =>
  text.match(/\p{Script=Han}/gu)?.length ?? 0;

// Between two characters of a word: at most four hanzi and no punctuation.
const GAP =
  "[^\\p{Script=Han}\\p{P}\\n]*(?:\\p{Script=Han}[^\\p{Script=Han}\\p{P}\\n]*){0,4}";

// Words are often split in use (搬了家, 拍了一张照), so the word's characters
// need only stand in order and near each other.
export const usesWord = (text: string, word: string) =>
  new RegExp([...word].join(GAP), "u").test(text);
