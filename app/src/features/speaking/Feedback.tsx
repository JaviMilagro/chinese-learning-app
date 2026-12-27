// The feedback on a finished practice (docs/test-me-speaking.md §2): asked for
// once, and again only at "Try again". The answers stay in memory until the
// screen is left, so a failure loses none.

import { useEffect, useState } from "react";
import { api, ApiError } from "../../data/api";
import { saveWords } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { byId } from "../../lib/levels";
import { wordsOfLevel } from "../../lib/words";
import { Button } from "../../ui/Button";
import {
  ConversationFeedback,
  type SuggestedWord,
} from "../../ui/ConversationFeedback";
import { Disclosure } from "../../ui/Disclosure";
import { Notice } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { useLeave } from "../../ui/useLeave";
import { Frame } from "./Frame";
import type { Attempt } from "./Session";
import styles from "./speaking.module.css";
import { once, opensAgain } from "./Trouble";

type Made = Awaited<ReturnType<typeof api.speakingFeedback>>;

type Asked =
  | { status: "waiting" }
  | { status: "made"; feedback: Made }
  | { status: "failed"; why: string; again: boolean };

const STATES = { done: "Done ✓", partly: "Partly", not_yet: "Not yet" };

const failure = (error: unknown): Asked => {
  const code = error instanceof ApiError ? error.code : null;
  if (error instanceof ApiError && code === "cap_reached")
    return {
      status: "failed",
      why: `Today's limit for speaking feedback is used up. ${opensAgain(error.resetsAt)}`,
      again: false,
    };
  const why =
    code === "not_signed_in"
      ? "Please sign in again. Your feedback was not made."
      : navigator.onLine
        ? "The feedback could not be made. Your answers are still here."
        : "You are offline. Your answers are still here: try again when you are connected again.";
  return { status: "failed", why, again: true };
};

// A word goes to Vocabulary as its card, or with what there is to show where the
// app has none for it.
async function save(words: SuggestedWord[]) {
  const items = await Promise.all(
    words.map(async ({ word, pinyin, level, meanings }) => {
      const cards = level > CONTENT_MAX_LEVEL ? [] : await wordsOfLevel(level);
      const card =
        cards.find((one) => one.word === word && one.pinyin === pinyin) ??
        cards.find((one) => one.word === word);
      return card
        ? { itemKey: card.id, level }
        : { itemKey: word, level, snapshot: { word, pinyin, meanings } };
    }),
  );
  await saveWords(items, "test");
}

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
      // No more than the server takes, though no real answer comes near it.
      answers: answers.map(({ itemId, text, uncertain }) => ({
        itemId,
        text: text.slice(0, 1000),
        uncertain: uncertain.slice(0, 100).map((one) => one.slice(0, 100)),
      })),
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
          <>
            <p role="status" className={styles.quiet}>
              Getting your feedback. This can take a minute. If you leave now,
              it is lost.
            </p>
            <Loading />
          </>
        ) : (
          <>
            <Notice className={styles.notice}>{asked.why}</Notice>
            {asked.again && (
              <Button
                onClick={once(() => {
                  setAsked({ status: "waiting" });
                  setTries(tries + 1);
                })}
              >
                Try again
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
        onSave={save}
      >
        <Disclosure label="Part-by-part breakdown" plain>
          {partChecks.map((one) => (
            <p key={one.part} className={styles.check}>
              <strong>
                Part {one.part} · {exam.speaking?.parts[one.part - 1]?.name}
              </strong>{" "}
              — {STATES[one.state]}
              {one.note && <span>{one.note}</span>}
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
