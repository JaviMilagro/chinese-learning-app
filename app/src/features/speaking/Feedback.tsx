// The feedback on a finished practice (docs/test-me-speaking.md §2): asked for
// once, and again only at "Try again". The answers stay in memory until the
// screen is left, so a failure loses none.

import { useState } from "react";
import { api } from "../../data/api";
import { saveSuggestedWords } from "../../data/functions";
import { useWaking, WAKING } from "../../data/open";
import { useSignInAgain } from "../../data/useSignInAgain";
import { byId } from "../../lib/levels";
import { once } from "../../lib/once";
import { Button } from "../../ui/Button";
import { ConversationFeedback } from "../../ui/ConversationFeedback";
import { Disclosure } from "../../ui/Disclosure";
import { Dock } from "../../ui/Dock";
import { FeedbackPending, useAsked } from "../../ui/FeedbackPending";
import { Pattern } from "../../ui/Pattern";
import { useLeave } from "../../ui/useLeave";
import { Frame } from "./Frame";
import type { Attempt } from "./Session";
import styles from "./speaking.module.css";

const STATES = { done: "Done ✓", partly: "Partly", not_yet: "Not yet" };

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
  const { asked, again } = useAsked((signal) => {
    const { level, setId, answers } = sent;
    return api.speakingFeedback({ level, setId, answers }, signal);
  });
  const signInAgain = useSignInAgain();
  const waking = useWaking(asked.status === "waiting");
  const leave = useLeave("/test?tab=speaking");
  const { label, exam } = byId(sent.level);

  const why =
    sent.capped === "closed"
      ? "HSK Speaking is not available now"
      : "Today's limit for HSK Speaking is used up";
  const early = sent.capped && `${why}, so the practice ended early.`;
  // Not to be had for the same reason: it is said once, with what it costs.
  const closedToo =
    sent.capped === "closed" &&
    asked.status === "failed" &&
    (asked.error as { code?: unknown } | null)?.code === "not_available";
  const ended = early && !closedToo && <p className={styles.quiet}>{early}</p>;
  const title = `${label} Speaking feedback`;

  if (asked.status !== "made")
    return (
      <Frame title={title} onBack={leave}>
        {ended}
        <FeedbackPending
          failure={asked.status === "failed" ? asked : undefined}
          waiting={`${waking ? WAKING : "Getting your feedback. This can take a minute."} If you leave now, it is lost.`}
          kept="Your answers are"
          capped={(opens) =>
            `Today's limit for speaking feedback is used up, so these answers will not be reviewed. Feedback opens again ${opens}.`
          }
          unavailable={`${closedToo ? String(early) : "The feedback could not be made. It is not available now."} These answers will not be reviewed.`}
          leaveLabel="Back to Test Me"
          onRetry={again}
          onSignIn={signInAgain}
          onLeave={leave}
        />
      </Frame>
    );

  const { partChecks } = asked.value;
  const done = partChecks.filter((one) => one.state === "done").length;
  return (
    <Frame title={title} onBack={leave} bare>
      {ended}
      <ConversationFeedback
        feedback={asked.value}
        badge="Practice feedback"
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
      {/* The way on stays in view; the way back is at the end of the page. */}
      <Dock long>
        <Button onClick={once(onAgain)}>Practise again</Button>
      </Dock>
      <Button variant="secondary" onClick={once(leave)}>
        Back to Test Me
      </Button>
    </Frame>
  );
}
