// What a finished mock came to (docs/test-me.md §7, §10;
// design/TestMeMockResults.dc.html), in every state it can be in.

import type { TestResult } from "../../../data/results";
import { laterFrom, passRule, scoreOutOf } from "../../../lib/format";
import { byId, levelState, next } from "../../../lib/levels";
import { scoreTone, toneVariables, verdictTone } from "../../../lib/theme";
import { Button } from "../../../ui/Button";
import { Disclosure } from "../../../ui/Disclosure";
import { Dock } from "../../../ui/Dock";
import { Loading } from "../../../ui/Loading";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { SectionBackground } from "../../../ui/SectionBackground";
import { partName } from "./partNames";
import styles from "./report.module.css";

// What became of asking for the marking; "running" until it has answered.
export type Marking = "running" | "failed" | "capped";

const SECTIONS: Record<string, string> = {
  L: "Listening",
  R: "Reading",
  W: "Writing",
};

function Sections({ result }: { result: TestResult }) {
  const { exam } = byId(result.level);
  return (
    <ul className={styles.sections}>
      {(result.sections ?? []).map(({ id, score }) => (
        <li key={id} style={toneVariables(scoreTone(score, exam))}>
          <span>{SECTIONS[id] ?? id}</span>{" "}
          <progress
            aria-hidden="true"
            value={score}
            max={100}
            className={styles.bar}
          />
          <span className={styles.value}>{score} / 100</span>
        </li>
      ))}
    </ul>
  );
}

// Writing has no score yet: what is happening, and the way to try again.
function Waiting({
  marking,
  online,
  onRetry,
}: {
  marking: Marking;
  online: boolean;
  onRetry: () => void;
}) {
  const running = marking === "running" && online;
  return (
    <div className={styles.waiting}>
      {/* Stays in place, so that a change in it is read out. */}
      <p role="status">
        {!online
          ? "Writing can be marked when you're back online."
          : marking === "running"
            ? "Writing is being marked…"
            : marking === "capped"
              ? "Today's markings are used up. Writing can be marked tomorrow."
              : "Writing could not be marked yet."}
      </p>
      <p>Your total and result appear once Writing is marked.</p>
      {!running && online && marking === "failed" && (
        <Button
          variant="secondary"
          onClick={(clicks) => {
            if (clicks < 2) onRetry();
          }}
        >
          Try again
        </Button>
      )}
    </div>
  );
}

// The total, the line it is measured against, and what a pass opened.
function Verdict({ result, total }: { result: TestResult; total: number }) {
  const { exam, label } = byId(result.level);
  const rule = passRule(exam);
  const above = next(result.level);
  // Only a full mock unlocks (docs/test-me.md §2.2).
  const opened = result.passed && result.length === "full" ? above : null;
  return (
    <>
      <p className={styles.headline}>
        <span>Estimated score</span> <strong>{scoreOutOf(exam, total)}</strong>
      </p>
      <p>
        {label} {rule.label.toLowerCase()}: {rule.value}.
      </p>
      {result.passed !== null && (
        <p
          className={styles.badge}
          style={toneVariables(verdictTone(result.passed))}
        >
          {rule.gap(total)}
        </p>
      )}
      {opened && (
        <p className={styles.opened}>
          {opened.label} is open.
          {levelState(opened.id, opened.id) === "coming_later" &&
            ` ${laterFrom(opened.id)}.`}
        </p>
      )}
    </>
  );
}

function Parts({ result }: { result: TestResult }) {
  const writing = result.sections?.find((section) => section.id === "W");
  return (
    <Disclosure label="Part breakdown">
      <ul className={styles.parts}>
        {(result.parts ?? [])
          .filter((part) => !part.id.startsWith("W"))
          .map((part) => (
            <li key={part.id}>
              <span>{partName(result.level, part.id)}</span>{" "}
              <span className={styles.value}>
                {part.correct} / {part.items}
              </span>
            </li>
          ))}
        {writing && (
          <li>
            <span>Writing</span>{" "}
            <span className={styles.value}>{writing.score} / 100</span>
          </li>
        )}
      </ul>
    </Disclosure>
  );
}

export function Report({
  result,
  marking,
  online,
  onRetry,
  onDone,
}: {
  // As useMockResult answers: undefined while read, null when there is none,
  // "waiting" while it has still to be sent.
  result: TestResult | null | undefined | "waiting";
  marking: Marking;
  online: boolean;
  onRetry: () => void;
  onDone: () => void;
}) {
  const found = typeof result === "object" && result ? result : null;
  return (
    <SectionBackground section="testme">
      <ScreenHeader
        backLabel="Back to Test Me"
        onBack={onDone}
        label={
          found
            ? `${byId(found.level).label} · ${found.length === "mini" ? "Mini mock" : "Full mock"}`
            : "HSK mock"
        }
        labelLang="en"
        title="Score report"
      />
      {result === undefined && <Loading />}
      {result === null && <p>This result could not be found.</p>}
      {result === "waiting" && (
        <p role="status">
          Saved on this phone.{" "}
          {online
            ? "Sending your answers…"
            : "Your results will be ready when you're back online."}
        </p>
      )}
      {found && (
        <>
          <section className={styles.summary}>
            {found.total === null ? (
              <Waiting marking={marking} online={online} onRetry={onRetry} />
            ) : (
              <Verdict result={found} total={found.total} />
            )}
            <Sections result={found} />
          </section>
          <Parts result={found} />
        </>
      )}
      <Dock>
        <Button
          onClick={(clicks) => {
            if (clicks < 2) onDone();
          }}
        >
          Done
        </Button>
      </Dock>
    </SectionBackground>
  );
}
