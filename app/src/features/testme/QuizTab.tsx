// The Quick Quiz tab: what to practise, and the way back to earlier quizzes
// (docs/test-me.md §1, §10).

import { useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  useAskedItems,
  useLatestResult,
  useRetest,
} from "../../data/functions";
import { count, plural } from "../../lib/format";
import type { QuizFile } from "../../lib/content-types";
import { byId } from "../../lib/levels";
import { scoreTone } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { CardLink } from "../../ui/CardLink";
import { Disclosure } from "../../ui/Disclosure";
import { Replay } from "../../ui/Replay";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { tapCounts } from "../../lib/once";
import { Target } from "./icons";
import styles from "./hub.module.css";
import { quizAddress, resultsAddress, retestAddress } from "./addresses";
import { pickedSize, pickedSkills, SIZES, skillLabel, skillsIn } from "./picks";
import { useWithMocks } from "./mockQuestions";
import { QUIZ_FAILED, quizOfLevel } from "./quizFile";
import { canAsk, chooseQuestions } from "./quizRound";
import { RETEST_AT_ONCE, waiting } from "./retest";
import { percent } from "./score";

// Changes one pick in the address, from what the address holds by then: a
// second tap can come before the screen is drawn again.
type Change = (
  name: string,
  pick: (asked: string | null) => string | null,
) => void;

function Setup({
  level,
  quiz,
  change,
}: {
  level: number;
  quiz: QuizFile;
  change: Change;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const asked = useAskedItems(level);
  const offered = skillsIn(quiz.items.filter(canAsk));
  const skills = pickedSkills(params.get("skills"), offered);
  const size = pickedSize(params.get("n"));
  const pool = quiz.items.filter(
    (item) => canAsk(item) && item.skill && skills.includes(item.skill),
  ).length;
  const length = Math.min(size, pool);
  const named =
    skills.length === offered.length
      ? `All ${String(offered.length)}`
      : skills.map((skill) => skillLabel(skill, level)).join(", ");
  return (
    <>
      <div className={styles.group}>
        <h3 id="size">Number of questions</h3>
        <div role="group" aria-labelledby="size" className={styles.sizes}>
          {SIZES.map((n) => (
            <button
              key={n}
              type="button"
              className={styles.choice}
              aria-pressed={n === size}
              onClick={() => {
                change("n", () => String(n));
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <Disclosure label={`Skills · ${named}`} plain>
        <div role="group" aria-label="Skills" className={styles.skills}>
          {offered.map((skill) => {
            const on = skills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                className={styles.choice}
                aria-pressed={on}
                onClick={() => {
                  change("skills", (asked) => {
                    const ticked = pickedSkills(asked, offered);
                    const was = ticked.includes(skill);
                    // The last one stays ticked.
                    if (was && ticked.length === 1) return asked;
                    return offered
                      .filter((s) => (s === skill ? !was : ticked.includes(s)))
                      .join(",");
                  });
                }}
              >
                {skillLabel(skill, level)}
                <span aria-hidden="true" className={styles.tick}>
                  ✓
                </span>
              </button>
            );
          })}
        </div>
      </Disclosure>
      {pool < size && (
        <p className={styles.quiet}>
          There {pool === 1 ? "is" : "are"} only {plural(pool, "question")} for
          these skills.
        </p>
      )}
      <Button
        onClick={(clicks) => {
          // A second click would open the quiz twice.
          if (!tapCounts(clicks)) return;
          // As picked by now, though the screen may not show it yet.
          const picked = new URLSearchParams(window.location.search);
          const questions = chooseQuestions(
            quiz.items,
            pickedSkills(picked.get("skills"), offered),
            pickedSize(picked.get("n")),
            // Those had before come last.
            new Set(asked),
          );
          void navigate(
            quizAddress(
              level,
              questions.map((item) => item.itemId),
            ),
          );
        }}
      >
        Start {length}-question {byId(level).label} quiz
      </Button>
    </>
  );
}

// The retest list and the last quiz, once there is something in them.
function Earlier({ level, quiz }: { level: number; quiz: QuizFile }) {
  const retests = useRetest();
  const last = useLatestResult("quiz", level);
  const atLevel = (retests ?? []).filter((retest) => retest.level === level);
  const read = useWithMocks(
    quiz,
    atLevel.map((retest) => retest.itemId),
  );
  // Nothing is counted until the papers are read, so that the number does not
  // change under a tap. Papers that cannot be read add none.
  const listed = typeof read === "object" ? waiting(atLevel, read.file) : [];
  const label = byId(level).label;
  const score = last && percent(last.correctItems, last.totalItems);
  return (
    <>
      {listed.length > 0 && (
        <CardLink
          to={retestAddress(level, listed.slice(0, RETEST_AT_ONCE))}
          icon={<Replay />}
          title="Retest missed"
          text={plural(listed.length, `missed ${label} question`)}
        />
      )}
      {last && (
        <CardLink
          to={resultsAddress(level)}
          icon={<span className={styles.score}>{score}%</span>}
          tone={{
            ...scoreTone(Number(score), byId(level).exam),
            // The tile has no border to colour.
            border: "transparent",
          }}
          title={`Last ${label} quiz`}
          text={`${String(last.correctItems)} of ${String(last.totalItems)} right`}
        />
      )}
    </>
  );
}

export function QuizTab({ level, change }: { level: number; change: Change }) {
  const load = useCallback(() => quizOfLevel(level), [level]);
  const file = useLoaded(load);
  const { label, cumulativeWords } = byId(level);
  return (
    <WhenRead value={file} failure={QUIZ_FAILED}>
      {(quiz) => (
        <>
          <section className={styles.card}>
            <div className={styles.head}>
              <span className={styles.mark}>
                <Target />
              </span>
              <div className={styles.titles}>
                <h2>Quick Quiz</h2>
                <span>
                  {label} · {count(cumulativeWords)} words · instant feedback
                </span>
              </div>
            </div>
            {quiz ? (
              <Setup level={level} quiz={quiz} change={change} />
            ) : (
              <p className={styles.quiet}>
                Questions for {label} are coming later.
              </p>
            )}
          </section>
          {quiz && <Earlier level={level} quiz={quiz} />}
        </>
      )}
    </WhenRead>
  );
}
