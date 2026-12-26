// What a finished quiz came to (docs/test-me.md §4, §5.4).

import { useNavigate } from "react-router";
import { useRetest } from "../../data/functions";
import type { QuizFile, TestItem } from "../../lib/content-types";
import { passRule, plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { scoreTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { Disclosure } from "../../ui/Disclosure";
import { RouteButton } from "../../ui/RouteButton";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { retestAddress } from "./addresses";
import { headwordOf, useRouting } from "./missed";
import { skillLabel, skillsIn } from "./picks";
import { RETEST_AT_ONCE, waiting } from "./retest";
import styles from "./results.module.css";
import { percent } from "./score";

function BySkill({
  level,
  asked,
  missed,
}: {
  level: number;
  asked: readonly TestItem[];
  missed: readonly TestItem[];
}) {
  return (
    <Disclosure label="By skill">
      <ul className={styles.skills}>
        {skillsIn(asked).map((skill) => {
          const total = asked.filter((item) => item.skill === skill).length;
          const right =
            total - missed.filter((item) => item.skill === skill).length;
          return (
            <li
              key={skill}
              style={toneVariables(
                scoreTone(percent(right, total), byId(level).exam),
              )}
            >
              <span>{skillLabel(skill, level)}</span>{" "}
              <progress
                aria-hidden="true"
                value={right}
                max={total}
                className={styles.bar}
              />
              <span className={styles.part}>
                {right} / {total}
              </span>
            </li>
          );
        })}
      </ul>
    </Disclosure>
  );
}

function Missed({
  level,
  missed,
}: {
  level: number;
  missed: readonly TestItem[];
}) {
  const { sent, send } = useRouting();
  const left = missed.filter((item) => !sent(item));
  return (
    <>
      <div className={styles.listHead}>
        <h2>Items missed · {missed.length}</h2>
        <span>
          {missed.length - left.length} of {missed.length} saved
        </span>
      </div>
      <ul className={styles.list}>
        {missed.map((item) => {
          const { word, pinyin } = headwordOf(item);
          return (
            <li key={item.itemId} className={styles.item}>
              <p>
                <strong lang="zh-CN">{word}</strong>{" "}
                <span className={styles.pinyin}>{pinyin}</span>{" "}
                {item.skill && (
                  <span className={styles.tag}>
                    · {skillLabel(item.skill, level)}
                  </span>
                )}
              </p>
              <p>{item.review.oneLineExplanation}</p>
              <RouteButton
                dest={item.review.destination}
                sent={sent(item)}
                what={word || pinyin}
                onSend={() => void send([item])}
              />
            </li>
          );
        })}
      </ul>
      <Button
        variant="secondary"
        disabled={left.length === 0}
        onClick={(clicks) => {
          if (clicks < 2) void send(left);
        }}
      >
        {left.length > 0 ? "Save all missed items" : "All missed items saved ✓"}
      </Button>
    </>
  );
}

export function Results({
  level,
  quiz,
  total,
  correct,
  missed,
  asked,
  onDone,
}: {
  level: number;
  quiz: QuizFile;
  total: number;
  correct: number;
  missed: readonly TestItem[];
  // Null when the questions asked are not known.
  asked: readonly TestItem[] | null;
  // Out of the quiz, to the hub.
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const retests = useRetest();
  const again = waiting(
    (retests ?? []).filter((retest) => retest.level === level),
    quiz,
  );
  const { exam, label } = byId(level);
  const score = percent(correct, total);
  const line = exam.passRatio === null ? null : percent(exam.passRatio, 1);
  return (
    <>
      <ScreenHeader
        backLabel="Back to Test Me"
        onBack={onDone}
        label="测试 · cèshì"
        title="Quiz results"
      />
      <section
        className={styles.summary}
        style={toneVariables(scoreTone(score, exam))}
      >
        <span className={styles.score}>{score}%</span>
        <div>
          <p>
            {correct} of {plural(total, "question")} right
          </p>
          {line !== null && (
            <p className={styles.badge}>
              {score >= line ? "At or above" : "Below"} the {label}{" "}
              {passRule(exam).label.toLowerCase()} ({line}%)
            </p>
          )}
        </div>
      </section>
      {asked && <BySkill level={level} asked={asked} missed={missed} />}
      {missed.length > 0 && <Missed level={level} missed={missed} />}
      <div className={styles.foot}>
        {again.length > 0 && (
          <Button
            variant="neutral"
            onClick={(clicks) => {
              // In this screen's place, so that leaving it leads to the hub.
              if (clicks < 2)
                void navigate(
                  retestAddress(level, again.slice(0, RETEST_AT_ONCE)),
                  { replace: true },
                );
            }}
          >
            Retest missed
          </Button>
        )}
        <Button
          onClick={(clicks) => {
            if (clicks < 2) onDone();
          }}
        >
          New quiz
        </Button>
      </div>
    </>
  );
}
