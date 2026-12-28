// A feedback until it is there, the same after a talk and after a spoken
// practice: it is asked for once, the screen says what it waits for, and a
// failure says what can be done. It never offers Reload, which would lose what
// the screen holds.

import { useEffect, useState } from "react";
import { clockTime } from "../lib/format";
import { once } from "../lib/once";
import { Button } from "./Button";
import styles from "./FeedbackPending.module.css";
import { focusScreenHeading, Notice } from "./focus";
import { NeuralOrb } from "./NeuralOrb";

export type Asked<T> =
  | { status: "waiting" }
  | { status: "made"; value: T }
  | { status: "failed"; error: unknown };

// Asks on arrival, and again only at `again`. Leaving the screen aborts.
export function useAsked<T>(ask: (signal: AbortSignal) => Promise<T>) {
  // As it was on arrival: what it sends does not change any more.
  const [first] = useState(() => ask);
  const [tries, setTries] = useState(0);
  const [asked, setAsked] = useState<Asked<T>>({ status: "waiting" });

  useEffect(() => {
    const controller = new AbortController();
    first(controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) setAsked({ status: "made", value });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setAsked({ status: "failed", error });
      },
    );
    return () => {
      controller.abort();
    };
  }, [first, tries]);

  // What was waited for has come. A message that came with it keeps the focus.
  useEffect(() => {
    if (
      asked.status === "made" &&
      !document.activeElement?.matches('[role="alert"]')
    )
      focusScreenHeading();
  }, [asked.status]);

  return {
    asked,
    again: () => {
      setAsked({ status: "waiting" });
      setTries((n) => n + 1);
    },
  };
}

export function FeedbackPending({
  failure,
  waiting,
  kept,
  capped,
  unavailable,
  before = "",
  leaveLabel,
  onRetry,
  onSignIn,
  onLeave,
}: {
  // Without one, the screen is waiting.
  failure?: { error: unknown };
  waiting: string;
  // What a failure loses none of, such as "Your talk is".
  kept: string;
  // The words for a day's limit that the request is refused for, where it can
  // be. `opens` reads "at 08:00", or "later".
  capped?: (opens: string) => string;
  // In place of the words for "not available now", where asking later is not
  // possible: the way back is then the one thing left.
  unavailable?: string | undefined;
  // Opens the message of a failure: what else happened and is not yet said.
  before?: string;
  leaveLabel: string;
  onRetry: () => void;
  onSignIn: () => void;
  onLeave: () => void;
}) {
  if (!failure)
    return (
      <>
        {/* Something is going on. It stands still for less motion. */}
        <div className={styles.orb}>
          <NeuralOrb size={96} mode="thinking" />
        </div>
        <Notice key="waiting" className={styles.said}>
          {waiting}
        </Notice>
      </>
    );
  const { code, resetsAt } = (failure.error ?? {}) as {
    code?: unknown;
    resetsAt?: unknown;
  };
  const limit = code === "cap_reached" ? capped : undefined;
  const signedOut = code === "not_signed_in";
  const closed = code === "not_available";
  const retried = !limit && !signedOut && !closed;
  let why = navigator.onLine
    ? `The feedback could not be made. ${kept} still here.`
    : `You are offline. ${kept} still here: try again when you are connected again.`;
  if (closed)
    why =
      unavailable ?? "The feedback could not be made. It is not available now.";
  if (signedOut) why = "Please sign in again. Your feedback was not made.";
  if (limit)
    why = limit(
      typeof resetsAt === "string" ? `at ${clockTime(resetsAt)}` : "later",
    );
  return (
    <>
      <Notice key="failed" className={styles.said}>
        {before}
        {why}
      </Notice>
      {retried && <Button onClick={once(onRetry)}>Try again</Button>}
      {signedOut && <Button onClick={once(onSignIn)}>Sign in again</Button>}
      {!retried && (
        <Button
          variant={closed && unavailable ? "primary" : "ghost"}
          onClick={once(onLeave)}
        >
          {leaveLabel}
        </Button>
      )}
    </>
  );
}
