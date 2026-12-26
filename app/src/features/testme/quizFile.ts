// The Quick Quiz questions. Each level is a file of its own, read when it is
// first asked for and stored by the build, so it opens offline.

import type { MockStimulus, TestItem } from "../../lib/content-types";

export interface QuizFile {
  stimuli: MockStimulus[];
  items: TestItem[];
}

const FILES = import.meta.glob<QuizFile>(
  "../../../../data/content/quiz/hsk*.json",
  { import: "default" },
);

// Null for a level with no questions yet.
export async function quizOfLevel(level: number): Promise<QuizFile | null> {
  const name = `/hsk${String(level)}.json`;
  const file = Object.entries(FILES).find(([path]) => path.endsWith(name));
  return file ? file[1]() : null;
}
