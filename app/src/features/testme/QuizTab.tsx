// The Quick Quiz tab: what to practise, and the way back to earlier quizzes
// (docs/test-me.md §1, §10).

import { useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useLatestResult, useRetest } from "../../data/functions";
import { count, plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { scoreTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { ChevronRight } from "../../ui/Chevron";
import { Replay } from "../../ui/Replay";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { Target } from "./icons";
import styles from "./hub.module.css";
import { pickedSize, pickedSkills, SIZES, skillLabel, skillsIn } from "./picks";
import { quizOfLevel, type QuizFile } from "./quizFile";
import { percent } from "./score";

type Change = (name: string, value: string | null) => void;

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
  const offered = skillsIn(quiz.items);
  const skills = pickedSkills(params.get("skills"), offered);
  const size = pickedSize(params.get("n"));
  const pool = quiz.items.filter(
    (item) => item.skill && skills.includes(item.skill),
  ).length;
  const length = Math.min(size, pool);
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
                change("n", String(n));
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.group}>
        <h3 id="skills">Skills</h3>
        <div role="group" aria-labelledby="skills" className={styles.skills}>
          {offered.map((skill) => {
            const on = skills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                className={styles.choice}
                aria-pressed={on}
                onClick={() => {
                  // The last one stays ticked.
                  if (on && skills.length === 1) return;
                  change(
                    "skills",
                    offered
                      .filter((s) => (s === skill ? !on : skills.includes(s)))
                      .join(","),
                  );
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
      </div>
      {pool < size && (
        <p className={styles.quiet}>
          There {pool === 1 ? "is" : "are"} only {plural(pool, "question")} for
          these skills.
        </p>
      )}
      <Button
        onClick={(clicks) => {
          // A second click would open the quiz twice.
          if (clicks > 1) return;
          void navigate(
            `/test/quiz?${new URLSearchParams({
              level: String(level),
              n: String(size),
              skills: skills.join(","),
            }).toString()}`,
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
  // A missed mock question, or one since taken out, has no quiz screen.
  const waiting = (retests ?? []).filter(
    (retest) =>
      retest.level === level &&
      quiz.items.some((item) => item.itemId === retest.itemId),
  ).length;
  const label = byId(level).label;
  const score = last && percent(last.correctItems, last.totalItems);
  return (
    <>
      {waiting > 0 && (
        <Link to={`/test/retest?level=${String(level)}`} className={styles.row}>
          <span className={styles.again}>
            <Replay />
          </span>
          <span className={styles.titles}>
            <strong>Retest missed</strong>{" "}
            <span>{plural(waiting, `missed ${label} question`)}</span>
          </span>
          <ChevronRight />
        </Link>
      )}
      {last && (
        <Link
          to={`/test/quiz/results?level=${String(level)}`}
          className={styles.row}
        >
          <span
            className={styles.score}
            style={toneVariables(scoreTone(Number(score), byId(level).exam))}
          >
            {score}%
          </span>{" "}
          <span className={styles.titles}>
            <strong>Last {label} quiz</strong>{" "}
            <span>
              {last.correctItems} of {last.totalItems} right
            </span>
          </span>
          <ChevronRight />
        </Link>
      )}
    </>
  );
}

export function QuizTab({ level, change }: { level: number; change: Change }) {
  const load = useCallback(() => quizOfLevel(level), [level]);
  const file = useLoaded(load);
  const { label, cumulativeWords } = byId(level);
  return (
    <WhenRead value={file} failure="The questions could not be loaded.">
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
