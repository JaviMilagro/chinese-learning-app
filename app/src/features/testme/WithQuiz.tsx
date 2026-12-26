// The questions of a level, for a screen that needs them: without any, the hub.

import { useCallback, type ReactNode } from "react";
import { Navigate } from "react-router";
import type { QuizFile } from "../../lib/content-types";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { QUIZ_FAILED, quizOfLevel } from "./quizFile";

export function WithQuiz({
  level,
  children,
}: {
  level: number;
  children: (quiz: QuizFile) => ReactNode;
}) {
  const load = useCallback(() => quizOfLevel(level), [level]);
  const file = useLoaded(load);
  return (
    <WhenRead value={file} failure={QUIZ_FAILED}>
      {(quiz) => (quiz ? children(quiz) : <Navigate to="/test" replace />)}
    </WhenRead>
  );
}
