// The feedback on a talk, in place of the ended call (docs/talk-to-me.md §4.3).
// It is what the finish of the talk answers, so "Try again" sends that again.
// The server keeps it with the talk; the app shows it here alone.

import { useState, type ReactNode } from "react";
import { saveSuggestedWords } from "../../data/functions";
import { useSignInAgain } from "../../data/useSignInAgain";
import type { Routes } from "../../lib/api-types";
import { clockTime, duration } from "../../lib/format";
import { byId } from "../../lib/levels";
import { once } from "../../lib/once";
import { Button } from "../../ui/Button";
import { ConversationFeedback } from "../../ui/ConversationFeedback";
import { Dock } from "../../ui/Dock";
import { FeedbackPending, useAsked } from "../../ui/FeedbackPending";
import { Notice } from "../../ui/focus";
import { Pattern } from "../../ui/Pattern";
import { ScreenHeader } from "../../ui/ScreenHeader";
import styles from "./feedback.module.css";
import { Refused } from "./finish";

export type Finished = Routes["POST /talk/sessions/{id}/finish"]["answer"];
type Made = NonNullable<Finished["feedback"]>;

// The day's limits follow UTC (docs/contracts/api.md, rule 4): the next starts
// at its midnight.
const nextDay = () => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  ).toISOString();
};

function headerLine({ topic, level, durationSeconds }: Made): ReactNode {
  const length = duration(durationSeconds);
  return topic ? (
    <>
      {topic.title} · <span lang="zh-CN">{topic.zh}</span> (
      <span lang="zh-Latn">{topic.pinyin}</span>) · {length}
    </>
  ) : (
    <>
      <span lang="zh-CN">小雅</span> (<span lang="zh-Latn">Xiǎoyǎ</span>) ·{" "}
      {byId(level).label} · {length}
    </>
  );
}

export function Feedback({
  about,
  lost,
  ask,
  onAgain,
  onLeave,
}: {
  // The talk's title, for the header until the feedback says more.
  about: string;
  // Whether the call was cut off and not ended.
  lost: boolean;
  // What the finish of the talk answers. Sends it again after a failure.
  ask: () => Promise<Finished>;
  onAgain: () => void;
  onLeave: () => void;
}) {
  const { asked, again } = useAsked(async () => {
    // Refused for good is an answer too: there is nothing to send again.
    const answer = await ask().catch((error: unknown) => {
      if (!(error instanceof Refused)) throw error;
      return { feedback: undefined, reason: "refused" as const };
    });
    return { ...answer, opensAt: nextDay() };
  });
  const signInAgain = useSignInAgain();
  // A lost call is said by the message that takes the focus on arrival, and by
  // that of a failure, which may replace it at once. Else the words stand on
  // the screen.
  const [retried, setRetried] = useState(false);
  const announces = lost && asked.status === "waiting" && !retried;
  const lostSaid = "The connection was lost.";
  const made = asked.status === "made" ? asked.value : undefined;
  const feedback = made?.feedback;
  return (
    <div className={styles.screen}>
      <ScreenHeader
        label={feedback ? headerLine(feedback) : <Pattern text={about} />}
        labelLang="en"
        title="Session feedback"
        backLabel="Back to Talk To Me"
        onBack={onLeave}
      />
      {lost && !announces && asked.status !== "failed" && (
        <p className={styles.said}>{lostSaid}</p>
      )}
      {!made ? (
        <section className={styles.card}>
          <FeedbackPending
            failure={asked.status === "failed" ? asked : undefined}
            waiting={`${announces ? `${lostSaid} ` : ""}Getting your feedback. This can take a minute. If you leave now, you will not see it.`}
            kept="Your talk is"
            before={lost ? `${lostSaid} ` : ""}
            leaveLabel="Back to Talk To Me"
            onRetry={() => {
              setRetried(true);
              again();
            }}
            onSignIn={signInAgain}
            onLeave={onLeave}
          />
        </section>
      ) : (
        <>
          {feedback ? (
            <ConversationFeedback
              feedback={feedback}
              noFixes="No fixes needed — smooth conversation!"
              onSave={(words) => saveSuggestedWords(words, "talk")}
            />
          ) : (
            <section className={styles.card}>
              <Notice className={styles.said}>
                {made.reason === "cap_reached" &&
                  `Today's feedback is used up. It opens again at ${clockTime(made.opensAt)}.`}
                {made.reason === "too_short" &&
                  "Chat was too short for feedback."}
                {made.reason === "refused" &&
                  "No feedback can be made for this talk."}
              </Notice>
            </section>
          )}
          {/* The way on stays in view; the way back is at the end of the page. */}
          <Dock long>
            <Button onClick={once(onAgain)}>New talk</Button>
          </Dock>
          <Button variant="secondary" onClick={once(onLeave)}>
            Back to Talk To Me
          </Button>
        </>
      )}
    </div>
  );
}
