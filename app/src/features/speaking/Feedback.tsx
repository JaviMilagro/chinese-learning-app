// The feedback on a finished practice (docs/test-me-speaking.md §2): asked for
// once, and again only at "Try again". The answers stay in memory until the
// screen is left, so a failure loses none.

import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { api, ApiError } from "../../data/api";
import { countUnsaved, signOut } from "../../data/account";
import { saveSuggestedWords } from "../../data/functions";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { ConversationFeedback } from "../../ui/ConversationFeedback";
import { Disclosure } from "../../ui/Disclosure";
import { focusScreenHeading, Notice } from "../../ui/focus";
import { Pattern } from "../../ui/Pattern";
import { useLeave } from "../../ui/useLeave";
import { Frame } from "./Frame";
import type { Attempt } from "./Session";
import styles from "./speaking.module.css";
import { clockTime, once } from "./Trouble";

type Made = Awaited<ReturnType<typeof api.speakingFeedback>>;

type Asked =
  | { status: "waiting" }
  | { status: "made"; feedback: Made }
  // `next` is what can be done about it.
  | { status: "failed"; why: string; next: "again" | "signIn" | "leave" };

const STATES = { done: "Done ✓", partly: "Partly", not_yet: "Not yet" };

const failure = (error: unknown): Asked => {
  const code = error instanceof ApiError ? error.code : null;
  if (error instanceof ApiError && code === "cap_reached") {
    const when = error.resetsAt ? clockTime(error.resetsAt) : null;
    return {
      status: "failed",
      why: `Today's limit for speaking feedback is used up, so these answers will not be reviewed. Feedback opens again ${when ? `at ${when}` : "later"}.`,
      next: "leave",
    };
  }
  if (code === "not_signed_in")
    return {
      status: "failed",
      why: "Please sign in again. Your feedback was not made.",
      next: "signIn",
    };
  return {
    status: "failed",
    why: navigator.onLine
      ? "The feedback could not be made. Your answers are still here."
      : "You are offline. Your answers are still here: try again when you are connected again.",
    next: "again",
  };
};

export function Feedback({
  attempt,
  onAgain,
}: {
  attempt: Attempt;
  // Starts another practice.
  onAgain: () => void;
}) {
  // The attempt as it was handed over: the answers do not change any more.
  const [sent] = useState(attempt);
  const [tries, setTries] = useState(0);
  const [asked, setAsked] = useState<Asked>({ status: "waiting" });
  const leave = useLeave("/test?tab=speaking");
  const { label, exam } = byId(sent.level);

  useEffect(() => {
    const controller = new AbortController();
    const { level, setId, answers } = sent;
    const attempted = {
      level,
      setId,
      answers,
    };
    api.speakingFeedback(attempted, controller.signal).then(
      (feedback) => {
        if (!controller.signal.aborted) setAsked({ status: "made", feedback });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setAsked(failure(error));
      },
    );
    return () => {
      controller.abort();
    };
  }, [sent, tries]);

  // What was waited for has come.
  useEffect(() => {
    if (asked.status === "made") focusScreenHeading();
  }, [asked.status]);

  // Signing out brings the sign-in screen. With work not yet sent, Profile does
  // it, which warns first.
  const navigate = useNavigate();
  const signInAgain = () => {
    void countUnsaved().then((unsaved) =>
      unsaved ? navigate("/profile") : signOut(),
    );
  };

  const ended = sent.capped && (
    <p className={styles.quiet}>
      Today's limit for recordings is used up, so the practice ended early.
    </p>
  );
  const title = `${label} Speaking feedback`;

  if (asked.status !== "made")
    return (
      <Frame title={title} onBack={leave}>
        {ended}
        {asked.status === "waiting" ? (
          // No Loading, which would offer a reload: that loses the answers.
          <Notice key="waiting" className={styles.quiet}>
            Getting your feedback. This can take a minute. If you leave now, it
            is lost.
          </Notice>
        ) : (
          <>
            <Notice key="failed" className={styles.notice}>
              {asked.why}
            </Notice>
            {asked.next === "again" && (
              <Button
                onClick={once(() => {
                  setAsked({ status: "waiting" });
                  setTries(tries + 1);
                })}
              >
                Try again
              </Button>
            )}
            {asked.next === "signIn" && (
              <Button onClick={once(signInAgain)}>Sign in again</Button>
            )}
            {asked.next !== "again" && (
              <Button variant="ghost" onClick={once(leave)}>
                Back to Test Me
              </Button>
            )}
          </>
        )}
      </Frame>
    );

  const { partChecks } = asked.feedback;
  const done = partChecks.filter((one) => one.state === "done").length;
  return (
    <Frame title={title} onBack={leave} bare>
      {ended}
      <ConversationFeedback
        feedback={asked.feedback}
        badge="Estimated"
        summary={`${String(done)} of ${String(partChecks.length)} parts done`}
        onSave={(words) => saveSuggestedWords(words, "test")}
      >
        <Disclosure label="Part-by-part breakdown" plain>
          {partChecks.map((one) => (
            <p key={one.part} className={styles.check}>
              <strong>
                Part {one.part} · {exam.speaking?.parts[one.part - 1]?.name}
              </strong>{" "}
              — {STATES[one.state]}
              {one.note && (
                <span>
                  <Pattern text={one.note} prose />
                </span>
              )}
            </p>
          ))}
        </Disclosure>
      </ConversationFeedback>
      <Button onClick={once(onAgain)}>Practise again</Button>
      <Button variant="secondary" onClick={once(leave)}>
        Back to Test Me
      </Button>
    </Frame>
  );
}
