// What all three parts of HSK Speaking say when an answer could not be recorded
// or sent, and what can then be done. Every state of trouble has a way on.

import { useEffect, useState } from "react";
import { useWaking, WAKING } from "../../data/open";
import { clockTime } from "../../lib/format";
import { MIC_SAID } from "../../lib/microphone";
import { once } from "../../lib/once";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/focus";
import styles from "./speaking.module.css";
import type { Recording, Trouble } from "./useRecording";

const SAID: Record<Exclude<Trouble, "cap">, string> = {
  empty: "We heard nothing.",
  quiet: "That was very quiet.",
  full: "That is as long as a recording can be.",
  hidden: "Recording stopped because you left the app.",
  held: "Recording ended while you were deciding.",
  lost: "The microphone stopped.",
  unsent: "Your answer was not sent.",
  closed:
    "Your answer was not sent. HSK Speaking is not available now. The practice ends here.",
  offline:
    "You are offline. Your answer is still here: send it when you are connected again.",
  signedOut: "Please sign in again. Your answer was not sent.",
  ...MIC_SAID,
};

// How long a sending takes before the learner is told, and offered a way out.
const SLOW_SEND_MS = 15_000;

export function SlowSending({ onCancel }: { onCancel: () => void }) {
  const [slow, setSlow] = useState(false);
  // A server that sleeps is said at once: the answer is sent when it wakes.
  const waking = useWaking();
  useEffect(() => {
    const timer = setTimeout(() => {
      setSlow(true);
    }, SLOW_SEND_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  if (!slow && !waking) return null;
  return (
    <>
      <Notice className={styles.notice}>
        {waking ? WAKING : "This is taking a while."}
      </Notice>
      <Button variant="tinted" onClick={once(onCancel)}>
        Cancel
      </Button>
    </>
  );
}

// The day's limit, and when it opens again. It follows UTC, so no day is named
// where the time is not known.
const capMessage = (resetsAt: string | undefined) =>
  `Today's limit for HSK Speaking is used up. ${
    resetsAt ? `It opens again at ${clockTime(resetsAt)}.` : "Try again later."
  } The practice ends here.`;

export function TroublePanel({
  state,
  retry,
  onSend,
}: {
  state: Extract<Recording, { phase: "trouble" }>;
  // The way to another try: to record, or to hear the sentence first.
  retry: { label: string; act: () => void };
  onSend: () => void;
}) {
  const { trouble, kept, resetsAt } = state;
  // Where the practice ends here, nothing is left to try.
  if (trouble === "cap" || trouble === "closed")
    return (
      <Notice className={styles.notice}>
        {trouble === "cap" ? capMessage(resetsAt) : SAID.closed}
      </Notice>
    );
  return (
    <>
      <Notice className={styles.notice}>{SAID[trouble]}</Notice>
      {kept && (
        <Button onClick={once(onSend)}>
          {trouble === "unsent" ||
          trouble === "offline" ||
          trouble === "signedOut"
            ? "Send again"
            : "Send it anyway"}
        </Button>
      )}
      <Button variant={kept ? "tinted" : "primary"} onClick={once(retry.act)}>
        {retry.label}
      </Button>
    </>
  );
}
