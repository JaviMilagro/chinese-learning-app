// What all three parts of HSK Speaking say when an answer could not be recorded
// or sent, and what can then be done. Every state of trouble has a way on.

import { useEffect, useState } from "react";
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
  offline:
    "You are offline. Your answer is still here: send it when you are connected again.",
  signedOut: "Please sign in again. Your answer was not sent.",
  denied:
    "Microphone access is off. Allow it for this site in your browser, then try again.",
  none: "No microphone was found. Connect one, then try again.",
  busy: "The microphone is busy. End your call or close the app that uses it, then try again.",
  unsupported: "This browser cannot record. Try another browser.",
};

// The button that appears where another was takes no second tap of a double
// tap.
export const once = (act: () => void) => (clicks: number) => {
  if (clicks <= 1) act();
};

// How long a sending takes before the learner is told, and offered a way out.
const SLOW_SEND_MS = 15_000;

export function SlowSending({ onCancel }: { onCancel: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSlow(true);
    }, SLOW_SEND_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  if (!slow) return null;
  return (
    <>
      <Notice className={styles.notice}>This is taking a while.</Notice>
      <Button variant="tinted" onClick={once(onCancel)}>
        Cancel
      </Button>
    </>
  );
}

// When a day's limit opens again, on the learner's clock. The limit follows UTC,
// so no day is named where the time is not known.
export const opensAgain = (resetsAt: string | undefined) =>
  resetsAt
    ? `It opens again at ${new Date(resetsAt).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      })}.`
    : "Try again later.";

const capMessage = (resetsAt: string | undefined) =>
  `Today's limit for recordings is used up. ${opensAgain(resetsAt)} The practice ends here.`;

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
  if (trouble === "cap")
    return <Notice className={styles.notice}>{capMessage(resetsAt)}</Notice>;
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
