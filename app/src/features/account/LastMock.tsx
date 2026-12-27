// The last mock on the profile (docs/account.md §3.4 and §8), in the words and
// tones of the mock report.

import type { TestResult, WaitingMock } from "../../data/results";
import {
  ONLY_FULL_OPENS,
  passRule,
  scoreOutOf,
  SECTIONS,
  verdictOf,
} from "../../lib/format";
import { byId, next, type Exam } from "../../lib/levels";
import { hasMock, paperLength } from "../../lib/mocks";
import { scoreTone, toneVariables, verdictTone } from "../../lib/theme";
import { useOnline } from "../../ui/useOnline";
import styles from "./profile.module.css";

const titleOf = (level: number, length: "full" | "mini") =>
  `Last ${byId(level).label}${length === "mini" ? " mini" : ""} mock`;

// The pass line marked, and filled as far as the score where there is one.
function Bar({ exam, result }: { exam: Exam; result?: TestResult }) {
  if (exam.passRatio === null) return null;
  const total = result?.total ?? null;
  return (
    <span
      aria-hidden="true"
      className={styles.bar}
      style={result && toneVariables(verdictTone(result.passed === true))}
    >
      {total !== null && exam.maxScore !== null && (
        <span
          className={styles.fill}
          style={{ width: `${String((total / exam.maxScore) * 100)}%` }}
        />
      )}
      <span
        className={styles.mark}
        style={{ left: `${String(exam.passRatio * 100)}%` }}
      />
    </span>
  );
}

function Scored({ result, total }: { result: TestResult; total: number }) {
  const { exam } = byId(result.level);
  return (
    <>
      <p>
        <strong className={styles.score}>{scoreOutOf(exam, total)}</strong>{" "}
        <span className={styles.muted}>Estimated</span>
      </p>
      <Bar exam={exam} result={result} />
      <p className={styles.muted}>{passRule(exam).short}</p>
      {result.passed !== null && (
        <p
          className={styles.toned}
          style={toneVariables(verdictTone(result.passed))}
        >
          {verdictOf(exam, total, result.passed)}
        </p>
      )}
      {result.passed && result.length === "mini" && next(result.level) && (
        <p className={styles.muted}>{ONLY_FULL_OPENS}</p>
      )}
    </>
  );
}

export function LastMock({
  level,
  last,
  waiting,
}: {
  // The level a mock would be taken at.
  level: number;
  // As useLatestResult and useWaitingMock answer.
  last: TestResult | null | undefined;
  waiting: WaitingMock | undefined;
}) {
  const online = useOnline();
  // One still to be sent is newer than every result read.
  if (waiting)
    return (
      <div className={styles.mock}>
        <p>{titleOf(waiting.level, paperLength(waiting.formId))}</p>
        <p className={styles.muted}>Not sent yet, so there is no score.</p>
      </div>
    );
  if (last === undefined)
    return (
      <p className={styles.muted}>
        {online
          ? "Your last mock has not loaded yet."
          : "You are offline. Your last mock has not loaded."}
      </p>
    );
  if (last === null) {
    // Without a paper there is no mock to speak of.
    if (!hasMock(level)) return null;
    const { exam, label } = byId(level);
    return (
      <div className={styles.mock}>
        <p>No {label} mock taken yet</p>
        <Bar exam={exam} />
        <p className={styles.muted}>{passRule(exam).short}</p>
      </div>
    );
  }
  return (
    <div className={styles.mock}>
      <p>{titleOf(last.level, last.length ?? "full")}</p>
      {last.total === null ? (
        <p className={styles.muted}>No total yet: Writing is not marked.</p>
      ) : (
        <Scored result={last} total={last.total} />
      )}
    </div>
  );
}

// The score of each section of that mock, for the breakdown.
export function SectionScores({ result }: { result: TestResult }) {
  const { exam } = byId(result.level);
  return (
    <ul
      className={styles.sections}
      aria-label={`${titleOf(result.level, result.length ?? "full")} by section`}
    >
      {(result.sections ?? []).map(({ id, score }) => (
        <li key={id} className={styles.line}>
          <span className={styles.muted}>{SECTIONS[id] ?? id}</span>{" "}
          <strong
            className={styles.toned}
            style={toneVariables(scoreTone(score, exam))}
          >
            {score} / 100
          </strong>
        </li>
      ))}
    </ul>
  );
}
