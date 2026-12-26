// Sentence practice (docs/writing.md §4): which tasks a session has, and what
// is checked of a sentence. Its grammar is not.

import tasks from "../../../../data/content/writing/sentences.json";
import type { WritingSentenceTask } from "../../lib/content-types";
import { shuffled } from "../../lib/shuffle";

// The content check holds the file to the schema that the type comes from.
const all = tasks as readonly WritingSentenceTask[];
// As many as the exam's part.
const SESSION = 5;

export const tasksOf = (level: number) =>
  all.filter((task) => task.level === level);

export const pickTasks = (level: number) =>
  shuffled(tasksOf(level), Math.random).slice(0, SESSION);

export const hanziIn = (text: string) =>
  text.match(/\p{Script=Han}/gu)?.length ?? 0;
