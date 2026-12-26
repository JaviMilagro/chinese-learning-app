// The last quiz of a level, opened from the hub.

import { Navigate, useSearchParams } from "react-router";
import { useLatestResult } from "../../data/functions";
import { Loading } from "../../ui/Loading";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import type { QuizFile } from "../../lib/content-types";
import { questionById } from "./quizFile";
import { WithQuiz } from "./WithQuiz";
import { Results } from "./Results";

function Stored({ level, quiz }: { level: number; quiz: QuizFile }) {
  const leave = useLeave("/test");
  const last = useLatestResult("quiz", level);
  if (last === undefined) return <Loading />;
  if (last === null) return <Navigate to="/test" replace />;
  const found = (ids: readonly string[]) =>
    ids.flatMap((id) => questionById(quiz, id) ?? []);
  // All of them or none: a score by skill over some would be a wrong one.
  const asked = last.asked && found(last.asked);
  const missed = found(last.missed.map(({ itemId }) => itemId));
  return (
    <Results
      level={level}
      quiz={quiz}
      total={last.totalItems}
      correct={last.correctItems}
      missed={missed}
      unavailable={last.missed.length - missed.length}
      asked={asked?.length === last.asked?.length ? asked : null}
      onDone={leave}
    />
  );
}

export function LastQuiz() {
  const [params] = useSearchParams();
  const level = Number(params.get("level"));
  return (
    <SectionBackground section="testme">
      <WithQuiz level={level}>
        {(quiz) => <Stored level={level} quiz={quiz} />}
      </WithQuiz>
    </SectionBackground>
  );
}
