// A Quick Quiz, one question at a time (docs/test-me.md §1). The address names
// the questions; the answers stay in the history entry, so a reload goes on
// where it was.

import { useCallback, useEffect, useMemo } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import { useProfile } from "../../data/functions";
import { prefetchClips } from "../../lib/audio";
import type { QuizFile, TestItem } from "../../lib/content-types";
import { byId, selectable } from "../../lib/levels";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { skillLabel } from "./picks";
import { Question } from "./Question";
import { questionById, quizOfLevel } from "./quizFile";
import { canAsk, type Answer } from "./quizRound";

// Where the learner is: the question shown, and the answers given.
interface Progress {
  at: number;
  answers: readonly Answer[];
}

const START: Progress = { at: 0, answers: [] };

function Round({
  level,
  file,
  questions,
}: {
  level: number;
  file: QuizFile;
  questions: readonly TestItem[];
}) {
  const leave = useLeave("/test");
  const navigate = useNavigate();
  const location = useLocation();
  const { at, answers } = (location.state as Progress | null) ?? START;
  const item = questions[at] ?? questions[0];
  useEffect(() => {
    void prefetchClips(
      questions.map(
        (q) =>
          file.stimuli.find((s) => s.stimulusId === q.stimulusId)?.audio
            ?.path ?? null,
      ),
    );
  }, [file, questions]);
  if (!item) return <Navigate to="/test" replace />;
  const keep = (progress: Progress) => {
    void navigate(
      { search: location.search },
      { replace: true, state: progress },
    );
  };
  const last = at === questions.length - 1;
  return (
    <>
      <ProgressHeader
        backLabel="Back to Test Me"
        onBack={leave}
        label={`${byId(level).label} · ${item.skill ? skillLabel(item.skill, level) : ""}`}
        current={at + 1}
        total={questions.length}
      />
      <Question
        key={at}
        item={item}
        stimulus={file.stimuli.find((s) => s.stimulusId === item.stimulusId)}
        answer={answers[at]}
        onAnswer={(answer) => {
          keep({ at, answers: [...answers, answer] });
        }}
        next={last ? "Finish" : "Next question"}
        onNext={() => {
          if (last) leave();
          else keep({ at: at + 1, answers });
          scrollTo(0, 0);
        }}
      />
    </>
  );
}

// The questions the address names, if every one is there.
function Named({ level, file }: { level: number; file: QuizFile }) {
  const [params] = useSearchParams();
  const ids = params.get("q") ?? "";
  const questions = useMemo(() => {
    const found = [...new Set(ids.split(","))].map((id) => {
      const item = questionById(file, id);
      return item && canAsk(item) ? item : undefined;
    });
    return found.every((item) => item !== undefined) ? found : [];
  }, [file, ids]);
  return <Round level={level} file={file} questions={questions} />;
}

export function Quiz() {
  const profile = useProfile();
  const [params] = useSearchParams();
  const level = Number(params.get("level"));
  const load = useCallback(() => quizOfLevel(level), [level]);
  const file = useLoaded(load);
  return (
    <SectionBackground section="testme">
      {profile ? (
        selectable(profile).some(({ id }) => id === level) ? (
          <WhenRead value={file} failure="The questions could not be loaded.">
            {(quiz) =>
              quiz ? (
                <Named level={level} file={quiz} />
              ) : (
                <Navigate to="/test" replace />
              )
            }
          </WhenRead>
        ) : (
          <Navigate to="/test" replace />
        )
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
