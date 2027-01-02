// What a finished mock came to (docs/test-me.md §7, §10;
// design/TestMeMockResults.dc.html), in every state it can be in.

import { useEffect, useId, useRef } from "react";
import type { TestResult } from "../../../data/results";
import {
  ONLY_FULL_OPENS,
  passKept,
  passRule,
  scoreOutOf,
  SECTIONS,
  verdictOf,
} from "../../../lib/format";
import { WAKING } from "../../../data/open";
import { byId, levelState, next } from "../../../lib/levels";
import { scoreTone, toneVariables, verdictTone } from "../../../lib/theme";
import { Button } from "../../../ui/Button";
import { Disclosure } from "../../../ui/Disclosure";
import { Dock } from "../../../ui/Dock";
import { Loading } from "../../../ui/Loading";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { SectionBackground } from "../../../ui/SectionBackground";
import { MOCK_NAMES } from "../paper";
import { TimeUp } from "../TimeUp";
import { tapCounts } from "../../../lib/once";
import type { Marking } from "./marking";
import { partName } from "./partNames";
import styles from "./report.module.css";

// Where the marking is (marking.ts); of a used-up cap, "free" is one whose time
// has come since it was said.
type At = Marking["at"] | "free";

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

// What the learner is told while the result is on its way: one line that stays on
// the screen through every change, so that each is read out. The score itself is
// not said here: the focus moves to it.
function news(
  result: TestResult | null | undefined | "waiting",
  marking: At,
  online: boolean,
  resetsAt: string | undefined,
  waking: boolean,
) {
  if (result === "waiting" && waking) return `Saved on this phone. ${WAKING}`;
  if (result === "waiting")
    return online
      ? "Saved on this phone. Your answers are sent as soon as we can reach the server."
      : "Saved on this phone. Your results will be ready when you're back online.";
  if (!result) return "";
  if (result.total !== null) return "";
  if (!online) return "Writing can be marked when you're back online.";
  if (waking && (marking === "asked" || marking === "marking")) return WAKING;
  if (marking === "asked" || marking === "marking")
    return "Writing is being marked…";
  if (marking === "failed") return "Writing could not be marked yet.";
  if (marking === "closed") return "Writing cannot be marked now.";
  if (marking === "free") return "Writing can be marked now.";
  const again = resetsAt
    ? `from ${new Date(resetsAt).toLocaleString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit" })}`
    : "later";
  return `Today's markings are used up. Writing can be marked ${again}.`;
}

// The total, the line it is measured against, and what a pass opened.
function Verdict({
  result,
  total,
  ids,
}: {
  result: TestResult;
  total: number;
  // Of the score and of the verdict, which together name the card.
  ids: { score: string; verdict: string };
}) {
  const { exam, label } = byId(result.level);
  const rule = passRule(exam);
  const above = next(result.level);
  const opens = result.passed ? above : null;
  return (
    <>
      <p id={ids.score} className={styles.headline}>
        <span>Estimated score</span> <strong>{scoreOutOf(exam, total)}</strong>
      </p>
      <p>
        {label} {rule.label.toLowerCase()}: {rule.value}.
      </p>
      {result.passed !== null && (
        <p
          id={ids.verdict}
          className={styles.badge}
          style={toneVariables(verdictTone(result.passed))}
        >
          {verdictOf(exam, total, result.passed)}
        </p>
      )}
      {opens && (
        <p className={styles.opened}>
          {result.length !== "full"
            ? ONLY_FULL_OPENS
            : levelState(opens.id, opens.id) === "coming_later"
              ? passKept(opens.label)
              : `${opens.label} is open.`}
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
  refused,
  unsent,
  marking,
  resetsAt,
  online,
  onRetry,
  onReview,
  onWriting,
  onDone,
  timeUp = false,
  waking = false,
}: {
  // The server is being woken (data/open).
  waking?: boolean;
  // The clock handed the mock in, which is said above the score.
  timeUp?: boolean;
  // As useMockResult answers: undefined while read, null when there is none,
  // "waiting" while it has still to be sent.
  result: TestResult | null | undefined | "waiting";
  marking: At;
  // The name of this mock, when the server refused it and there is no result.
  refused?: string | undefined;
  // Which mock it is, while there is no result of it: still to be sent, or
  // refused.
  unsent?: { level: number; length: string } | undefined;
  // With "capped": when a marking is free again.
  resetsAt?: string | undefined;
  online: boolean;
  onRetry: () => void;
  // To what was missed.
  onReview: () => void;
  // To the feedback on the written sentences, when some has arrived.
  onWriting?: (() => void) | undefined;
  onDone: () => void;
}) {
  const found = typeof result === "object" && result ? result : null;
  const which = found ?? unsent;
  const line = useRef<HTMLParagraphElement>(null);
  const marked = found !== null && found.total !== null;
  // The card says it then, so the line above is only read out. It keeps its
  // room, so that the card stays where it is.
  const stuck =
    found !== null &&
    !marked &&
    online &&
    (marking === "failed" || marking === "closed");
  // The focus does not stay on a line that is not seen.
  const said = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (stuck && document.activeElement === line.current) said.current?.focus();
  }, [stuck]);
  // A score that arrives on a screen that was waiting for it takes the focus.
  const card = useRef<HTMLElement>(null);
  const waited = useRef(false);
  const waits = result === "waiting" || (found !== null && !marked);
  useEffect(() => {
    if (waits) waited.current = true;
    else if (marked && waited.current) card.current?.focus();
  }, [waits, marked]);
  const id = useId();
  const ids = { score: `${id}score`, verdict: `${id}verdict` };
  return (
    <SectionBackground section="testme">
      <ScreenHeader
        backLabel="Back to Test Me"
        onBack={onDone}
        label={
          which
            ? `${byId(which.level).label} · ${MOCK_NAMES[which.length === "mini" ? "mini" : "full"]}`
            : "HSK mock"
        }
        labelLang="en"
        title="Score report"
      />
      {timeUp && <TimeUp />}
      {result === undefined && <Loading />}
      {result === null && (
        <p>
          {refused
            ? `This ${refused} could not be saved.`
            : "This result could not be found."}
        </p>
      )}
      <p
        ref={line}
        role="status"
        tabIndex={-1}
        className={
          marked || !result
            ? styles.unseen
            : `${String(styles.news)} ${stuck ? String(styles.silent) : ""}`
        }
      >
        {news(result, marking, online, resetsAt, waking)}
      </p>
      {found && (
        <>
          <section
            ref={card}
            className={styles.summary}
            tabIndex={marked ? -1 : undefined}
            aria-labelledby={marked ? `${ids.score} ${ids.verdict}` : undefined}
          >
            {found.total === null ? (
              <>
                <p ref={said} tabIndex={stuck ? -1 : undefined}>
                  {stuck
                    ? marking === "closed"
                      ? "Writing cannot be marked now. Your total and result appear once it is marked. Open this report again later."
                      : "Writing could not be marked yet. Your total and result appear once it is marked."
                    : online && marking === "marking"
                      ? "You can leave this screen. Your result will be here."
                      : "Your total and result appear once Writing is marked."}
                </p>
                {online &&
                  !["asked", "marking", "capped", "closed"].includes(
                    marking,
                  ) && (
                    <Button
                      variant="secondary"
                      onClick={(clicks) => {
                        if (!tapCounts(clicks)) return;
                        // The button goes while the marking runs.
                        line.current?.focus();
                        onRetry();
                      }}
                    >
                      Try again
                    </Button>
                  )}
              </>
            ) : (
              <Verdict result={found} total={found.total} ids={ids} />
            )}
            <Sections result={found} />
          </section>
          <Parts result={found} />
          {onWriting && (
            <Button
              variant="secondary"
              onClick={(clicks) => {
                if (tapCounts(clicks)) onWriting();
              }}
            >
              Writing feedback
            </Button>
          )}
          {found.missed.length > 0 && (
            <Button
              variant="secondary"
              onClick={(clicks) => {
                if (tapCounts(clicks)) onReview();
              }}
            >
              Items missed · {found.missed.length}
            </Button>
          )}
        </>
      )}
      <Dock>
        <Button
          onClick={(clicks) => {
            if (tapCounts(clicks)) onDone();
          }}
        >
          Done
        </Button>
      </Dock>
    </SectionBackground>
  );
}
