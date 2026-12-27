// A Quick Quiz, one question at a time (docs/test-me.md §1). The address names
// the questions; the answers stay in the history entry, so a reload goes on
// where it was.

import { useEffect, useMemo, useState } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import { clearRetest, saveQuizResult, useProfile } from "../../data/functions";
import { useCardLevels } from "../../data/missed";
import { prefetchClips } from "../../lib/audio";
import type { QuizFile, TestItem } from "../../lib/content-types";
import { byId, selectable } from "../../lib/levels";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { WhenRead } from "../../ui/WhenRead";
import { useLeave } from "../../ui/useLeave";
import { useWithMocks } from "./mockQuestions";
import { skillLabel, skillsIn } from "./picks";
import { Question } from "./Question";
import { QUIZ_FAILED, questionById } from "./quizFile";
import { isRight, sentenceOf, type Answer } from "./quizRound";
import { Results } from "./Results";
import { WithQuiz } from "./WithQuiz";

// Where the learner is: the question shown, or one past the last for the
// results, and the answers given. `id` names the quiz's result, so that it is
// stored once.
interface Progress {
  id: ReturnType<Crypto["randomUUID"]>;
  at: number;
  answers: readonly Answer[];
}

function Round({
  level,
  file,
  questions,
  retest,
  onRight,
  onFinish,
}: {
  level: number;
  file: QuizFile;
  questions: readonly TestItem[];
  retest: boolean;
  // What a right answer and the end of the round do, for whoever starts it.
  onRight?: (itemId: string) => void;
  onFinish?: (result: Parameters<typeof saveQuizResult>[0]) => void;
}) {
  const leave = useLeave("/test");
  const navigate = useNavigate();
  const location = useLocation();
  const [id] = useState(() => crypto.randomUUID());
  const progress = (location.state as Progress | null) ?? {
    id,
    at: 0,
    answers: [],
  };
  const { at, answers } = progress;
  const item = questions[at];
  useCardLevels(level);
  useEffect(() => {
    void prefetchClips(
      questions.flatMap((q) => [
        file.stimuli.find((s) => s.stimulusId === q.stimulusId)?.audio?.path ??
          null,
        q.audio?.path ?? null,
      ]),
    );
  }, [file, questions]);
  const keep = (next: Partial<Progress>) => {
    void navigate(
      { search: location.search },
      { replace: true, state: { ...progress, ...next } },
    );
  };
  const missed = questions.filter(
    (question, i) => !isRight(question, answers[i] ?? null),
  );
  if (questions.length === 0) return <Navigate to="/test" replace />;
  if (!item)
    return (
      <Results
        level={level}
        quiz={file}
        total={questions.length}
        correct={questions.length - missed.length}
        missed={missed}
        asked={questions}
        retest={retest}
        onDone={leave}
      />
    );
  const last = at === questions.length - 1;
  const finish = () => {
    onFinish?.({
      id: progress.id,
      level,
      totalItems: questions.length,
      correctItems: questions.length - missed.length,
      missed: missed.map((question) => {
        const answer = answers[questions.indexOf(question)] ?? null;
        return {
          itemId: question.itemId,
          answer:
            answer === null || typeof answer === "string"
              ? answer
              : sentenceOf(question, answer).join(""),
        };
      }),
      skills: skillsIn(questions),
      asked: questions.map((question) => question.itemId),
    });
  };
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
          if (isRight(item, answer)) onRight?.(item.itemId);
          keep({ answers: [...answers, answer] });
        }}
        next={last ? "See results" : "Next question"}
        onNext={() => {
          if (last) finish();
          keep({ at: at + 1 });
          scrollTo(0, 0);
        }}
      />
    </>
  );
}

// The questions the address names, if every one is there.
function Named({ level, quiz }: { level: number; quiz: QuizFile }) {
  const [params] = useSearchParams();
  const ids = params.get("q") ?? "";
  const named = useMemo(() => ids.split(","), [ids]);
  const read = useWithMocks(quiz, named);
  return (
    <WhenRead value={read} failure={QUIZ_FAILED}>
      {(file) => <Found level={level} file={file} ids={named} />}
    </WhenRead>
  );
}

function Found({
  level,
  file,
  ids,
}: {
  level: number;
  file: QuizFile;
  ids: readonly string[];
}) {
  const [params] = useSearchParams();
  const questions = useMemo(() => {
    const found = [...new Set(ids)].map((id) => questionById(file, id));
    return found.every((item) => item !== undefined) ? found : [];
  }, [file, ids]);
  const round = { level, file, questions };
  // A retest takes what is answered right off the list, and stores no result.
  return params.get("retest") === "1" ? (
    <Round {...round} retest onRight={(itemId) => void clearRetest(itemId)} />
  ) : (
    <Round
      {...round}
      retest={false}
      onFinish={(result) => void saveQuizResult(result)}
    />
  );
}

export function Quiz() {
  const profile = useProfile();
  const [params] = useSearchParams();
  const level = Number(params.get("level"));
  return (
    <SectionBackground section="testme">
      {profile ? (
        selectable(profile).some(({ id }) => id === level) ? (
          <WithQuiz level={level}>
            {(quiz) => <Named level={level} quiz={quiz} />}
          </WithQuiz>
        ) : (
          <Navigate to="/test" replace />
        )
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
