// The Quick Quiz questions. Each level is a file of its own, read when it is
// first asked for and stored by the build, so it opens offline.

import type { QuizFile } from "../../lib/content-types";
import { canAsk } from "./quizRound";

const FILES = import.meta.glob<QuizFile>(
  "../../../../data/content/quiz/hsk*.json",
  { import: "default" },
);

export const QUIZ_FAILED = "The questions could not be loaded.";

// Null for a level with no questions yet.
export async function quizOfLevel(level: number): Promise<QuizFile | null> {
  const name = `/hsk${String(level)}.json`;
  const file = Object.entries(FILES).find(([path]) => path.endsWith(name));
  return file ? file[1]() : null;
}

// The one place a question is looked up by its id, among those with a screen:
// a mock's are added here.
export const questionById = (quiz: QuizFile, id: string) =>
  quiz.items.find((item) => item.itemId === id && canAsk(item));
