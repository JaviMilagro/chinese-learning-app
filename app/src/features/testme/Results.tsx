// What a finished quiz came to (docs/test-me.md §4, §5.4).

import { useNavigate } from "react-router";
import { useRetest } from "../../data/functions";
import { useCardLevels, useRouting } from "../../data/missed";
import type { QuizFile, TestItem } from "../../lib/content-types";
import { passRule, plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { imageUrl } from "../../lib/media";
import { passMark, scoreTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { Disclosure } from "../../ui/Disclosure";
import { Dock } from "../../ui/Dock";
import { SaveAll, Unavailable } from "../../ui/Missed";
import { RouteButton } from "../../ui/RouteButton";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { retestAddress } from "./addresses";
import { useWithMocks } from "./mockQuestions";
import { headwordOf, underHeadword } from "../../lib/headword";
import { skillLabel, skillsIn } from "./picks";
import { RETEST_AT_ONCE, waiting } from "./retest";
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
    // Of the Dock's list, so that its button is kept above the docked ones.
    <div className={styles.list}>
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
    </div>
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
  const { sent, send } = useRouting();
  const left = missed.filter((item) => !sent(item));
  const every = unavailable > 0 ? "" : "all ";
  return (
    <>
      <div className={styles.listHead}>
        <h2>Items missed · {missed.length + unavailable}</h2>
        {missed.length > 0 && (
          <span>
            {missed.length - left.length} of {missed.length} saved
          </span>
        )}
      </div>
      <ul className={styles.list}>
        {missed.map((item) => {
          const { word, pinyin } = headwordOf(item);
          // A picture that is the right answer names the question.
          const picture = item.options.find(
            (option) => option.key === item.answer.correctKey,
          );
          return (
            <li key={item.itemId} className={styles.item}>
              <p>
                {picture?.image ? (
                  <img
                    className={styles.picture}
                    src={imageUrl(picture.image)}
                    alt={picture.alt ?? "Picture"}
                  />
                ) : (
                  <>
                    <strong lang="zh-CN">{word}</strong>{" "}
                    <span className={styles.pinyin}>{pinyin}</span>
                  </>
                )}{" "}
                {item.skill && (
                  <span className={styles.tag}>
                    · {skillLabel(item.skill, level)}
                  </span>
                )}
              </p>
              <p>
                {underHeadword(item.review.oneLineExplanation, word, pinyin)}
              </p>
              <RouteButton
                dest={item.review.destination}
                sent={sent(item)}
                what={word || pinyin || (picture?.alt ?? "Picture")}
                onSend={() => void send([item])}
              />
            </li>
          );
        })}
      </ul>
      <Unavailable count={unavailable} />
      {missed.length > 0 && (
        <SaveAll
          left={left.length}
          // "All" only when every miss is here to be saved.
          label={`Save ${every}missed items`}
          done={`${unavailable > 0 ? "Missed" : "All missed"} items saved ✓`}
          onSave={() => void send(left)}
        />
      )}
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
  unavailable = 0,
  retest = false,
  onDone,
}: {
  level: number;
  quiz: QuizFile;
  total: number;
  correct: number;
  missed: readonly TestItem[];
  // Null when the questions asked are not known.
  asked: readonly TestItem[] | null;
  // Missed questions that are no longer in the content.
  unavailable?: number;
  // A retest is over: it has its own title and way on, and no result is kept.
  retest?: boolean;
  // Out of the quiz, to the hub.
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const retests = useRetest();
  useCardLevels(level);
  const atLevel = (retests ?? []).filter((retest) => retest.level === level);
  const listed = useWithMocks(
    quiz,
    atLevel.map((retest) => retest.itemId),
  );
  const again =
    listed === undefined
      ? []
      : waiting(atLevel, listed === "failed" ? quiz : listed);
  const { exam, label } = byId(level);
  const score = percent(correct, total);
  const mark = passMark(score, exam);
  return (
    <>
      <ScreenHeader
        backLabel="Back to Test Me"
        onBack={onDone}
        label={`${label} · ${retest ? "Retest" : "Quick Quiz"}`}
        labelLang="en"
        title={retest ? "Retest results" : "Quiz results"}
      />
      <section
        className={styles.summary}
        style={toneVariables(scoreTone(score, exam))}
      >
        <ScoreRing score={score} />
        <div className={styles.words}>
          {/* Vocabulary's words for its quiz results. */}
          <p className={styles.headline}>
            {mark?.met ? "Nice work!" : "Round complete"}
          </p>
          <p>
            {correct} of {plural(total, "question")} right
          </p>
          {/* A retest is a few questions over again: no pass mark to name. */}
          {mark && !retest && (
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
      <Dock long={missed.length > 2}>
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
          {retest ? "Done" : "New quiz"}
        </Button>
      </Dock>
    </>
  );
}
