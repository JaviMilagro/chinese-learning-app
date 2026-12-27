// What "Retest missed" asks (docs/test-me.md §5.4): the listed questions.

import type { RetestItem } from "../../data/functions";
import type { QuizFile } from "../../lib/content-types";
import { questionById } from "./quizFile";

export const RETEST_AT_ONCE = 20;

// The ids that have a question here, oldest first: one since taken out, or of a
// paper the app no longer has, is passed over.
export const waiting = (
  listed: readonly RetestItem[],
  quiz: QuizFile,
): string[] =>
  listed
    .map(({ itemId }) => itemId)
    .filter((id) => questionById(quiz, id) !== undefined);
