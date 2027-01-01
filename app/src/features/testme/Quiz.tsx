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
import { prefetchImages } from "../../lib/media";
import type { QuizFile, TestItem } from "../../lib/content-types";
import { byId, selectable } from "../../lib/levels";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { useNeverShown } from "../../lib/update";
import { Reload } from "../../ui/Reload";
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

// Where the learner is: the questions gone past and the answers given, both by
// item id, since after a reload a retest may have more or fewer questions. `id`
// names the quiz's result, so that it is stored once.
interface Progress {
  id: ReturnType<Crypto["randomUUID"]>;
  passed: readonly string[];
  answers: Readonly<Record<string, Answer>>;
}

const isAnswer = (value: unknown) =>
  value === null ||
  typeof value === "string" ||
  (Array.isArray(value) && value.every((one) => typeof one === "number"));

// The progress the history entry keeps. Anything else counts as none, such as
// what an older version kept there.
function keptProgress(state: unknown): Progress | null {
  const { id, passed, answers } = (state ?? {}) as Partial<
    Record<keyof Progress, unknown>
  >;
  return typeof id === "string" &&
    Array.isArray(passed) &&
    passed.every((one) => typeof one === "string") &&
    typeof answers === "object" &&
    answers !== null &&
    !Array.isArray(answers) &&
    Object.values(answers).every(isAnswer)
    ? (state as Progress)
    : null;
}

function Round({
  level,
  quiz,
  file,
  questions,
  retest,
  onRight,
  onFinish,
}: {
  level: number;
  // The quiz's own questions, and the file those asked are read from.
  quiz: QuizFile;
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
  const progress = keptProgress(location.state) ?? {
    id,
    passed: [],
    answers: {},
  };
  const { passed, answers } = progress;
  const left = questions.filter((q) => !passed.includes(q.itemId));
  const item = left[0];
  useCardLevels(level);
  useEffect(() => {
    void prefetchClips(
      questions.flatMap((q) => [
        file.stimuli.find((s) => s.stimulusId === q.stimulusId)?.audio?.path ??
          null,
        q.audio?.path ?? null,
      ]),
    );
    void prefetchImages(
      questions.flatMap((q) => q.options.map((option) => option.image)),
    );
  }, [file, questions]);
  const keep = (next: Partial<Progress>) => {
    void navigate(
      { search: location.search },
      { replace: true, state: { ...progress, ...next } },
    );
  };
  const answerTo = (question: TestItem) => answers[question.itemId] ?? null;
  const missed = questions.filter(
    (question) => !isRight(question, answerTo(question)),
  );
  if (questions.length === 0) return <Navigate to="/test" replace />;
  if (!item)
    return (
      <Results
        level={level}
        quiz={quiz}
        total={questions.length}
        correct={questions.length - missed.length}
        missed={missed}
        asked={questions}
        retest={retest}
        onDone={leave}
      />
    );
  const last = left.length === 1;
  const finish = () => {
    onFinish?.({
      id: progress.id,
      level,
      totalItems: questions.length,
      correctItems: questions.length - missed.length,
      missed: missed.map((question) => {
        const answer = answerTo(question);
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
        current={questions.length - left.length + 1}
        total={questions.length}
      />
      <Question
        key={item.itemId}
        item={item}
        stimulus={file.stimuli.find((s) => s.stimulusId === item.stimulusId)}
        answer={answers[item.itemId]}
        onAnswer={(answer) => {
          if (isRight(item, answer)) onRight?.(item.itemId);
          keep({ answers: { ...answers, [item.itemId]: answer } });
        }}
        next={last ? "See results" : "Next question"}
        onNext={() => {
          if (last) finish();
          keep({ passed: [...passed, item.itemId] });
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
      {({ file, failed }) => (
        <Found
          level={level}
          quiz={quiz}
          file={file}
          unread={failed}
          ids={named}
        />
      )}
    </WhenRead>
  );
}

function Found({
  level,
  quiz,
  file,
  unread,
  ids,
}: {
  level: number;
  quiz: QuizFile;
  file: QuizFile;
  // A paper could not be read.
  unread: boolean;
  ids: readonly string[];
}) {
  const [params] = useSearchParams();
  const retest = params.get("retest") === "1";
  const questions = useMemo(() => {
    const found = [...new Set(ids)].map((id) => questionById(file, id));
    const there = found.filter((item) => item !== undefined);
    // A quiz is all of its questions or none. A retest goes on without those of
    // a paper that could not be read.
    return there.length === found.length || (retest && unread) ? there : [];
  }, [file, ids, retest, unread]);
  const nothingRead = retest && unread && questions.length === 0;
  useNeverShown(nothingRead);
  if (nothingRead) return <Reload>{QUIZ_FAILED}</Reload>;
  const round = { level, quiz, file, questions };
  // A retest takes what is answered right off the list, and stores no result.
  return retest ? (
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
