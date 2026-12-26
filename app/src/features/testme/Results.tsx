// What a finished quiz came to (docs/test-me.md §4, §5.4).

import type { TestItem } from "../../lib/content-types";
import { passRule, plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { passMark, scoreTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { Disclosure } from "../../ui/Disclosure";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { headwordOf } from "./headword";
import { skillLabel, skillsIn } from "./picks";
import styles from "./results.module.css";
import { percent } from "./score";

const RADIUS = 31;
const AROUND = 2 * Math.PI * RADIUS;

// The score in a ring filled as far (design/TestMeResults.dc.html).
function ScoreRing({ score }: { score: number }) {
  const circle = { cx: 38, cy: 38, r: RADIUS };
  return (
    <div className={styles.ring}>
      <svg aria-hidden="true" viewBox="0 0 76 76">
        <circle {...circle} className={styles.track} />
        {/* A round end would draw a dot for nothing. */}
        {score > 0 && (
          <circle
            {...circle}
            className={styles.arc}
            strokeDasharray={AROUND}
            strokeDashoffset={AROUND * (1 - score / 100)}
          />
        )}
      </svg>
      <span className={styles.score}>{score}%</span>
    </div>
  );
}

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
  unavailable,
}: {
  level: number;
  missed: readonly TestItem[];
  unavailable: number;
}) {
  return (
    <>
      <div className={styles.listHead}>
        <h2>Items missed · {missed.length + unavailable}</h2>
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
            </li>
          );
        })}
      </ul>
      {unavailable > 0 && (
        <p className={styles.tag}>
          {plural(unavailable, "question")} {unavailable === 1 ? "is" : "are"}{" "}
          no longer available.
        </p>
      )}
    </>
  );
}

export function Results({
  level,
  total,
  correct,
  missed,
  asked,
  unavailable = 0,
  onDone,
}: {
  level: number;
  total: number;
  correct: number;
  missed: readonly TestItem[];
  // Null when the questions asked are not known.
  asked: readonly TestItem[] | null;
  // Missed questions that are no longer in the content.
  unavailable?: number;
  // Out of the quiz, to the hub.
  onDone: () => void;
}) {
  const { exam, label } = byId(level);
  const score = percent(correct, total);
  const mark = passMark(score, exam);
  return (
    <>
      <ScreenHeader
        backLabel="Back to Test Me"
        onBack={onDone}
        label={`${label} · Quick Quiz`}
        labelLang="en"
        title="Quiz results"
      />
      <section
        className={styles.summary}
        style={toneVariables(scoreTone(score, exam))}
      >
        <ScoreRing score={score} />
        <div className={styles.words}>
          <p className={styles.headline}>Solid work!</p>
          <p>
            {correct} of {plural(total, "question")} right
          </p>
          {mark && (
            <p className={styles.badge}>
              {mark.met ? "At or above" : "Below"} the {label}{" "}
              {passRule(exam).label.toLowerCase()} ({mark.line}%)
            </p>
          )}
        </div>
      </section>
      {asked && <BySkill level={level} asked={asked} missed={missed} />}
      {missed.length + unavailable > 0 && (
        <Missed level={level} missed={missed} unavailable={unavailable} />
      )}
      <div className={styles.foot}>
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
