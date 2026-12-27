// The marking of a mock's sentences as the screens follow it: asked for by the
// score report, looked at by it and by the Mock tab (docs/test-me.md §10).

import { useEffect, useState } from "react";
import { NoAnswer } from "../../../data/api";
import { lookAtMarking, markMock } from "../../../data/functions";
import { useOnline } from "../../../ui/useOnline";

const LOOK_MS = 5_000;
// Refusals in a row before the marking has failed: one can come from a server
// that is only waking up.
const REFUSALS = 2;

// The marking under way of each result, so that coming back to the screen waits
// for the same one.
const running = new Map<string, ReturnType<typeof markMock>>();

export function mark(id: string) {
  const current =
    running.get(id) ??
    markMock(id).finally(() => {
      running.delete(id);
    });
  running.set(id, current);
  return current;
}

// Looks at a marking, at once and then every 5 s while the page is visible,
// until it is done or has failed. `refusals` are those already had. Returns how
// to stop looking.
export function follow(
  id: string,
  refusals: number,
  { onRunning, onFailed }: { onRunning?: () => void; onFailed: () => void },
) {
  let refused = refusals;
  let out = false;
  let stopped = false;
  // A look can be stopped while it is out.
  const over = () => stopped;
  const stop = () => {
    stopped = true;
    clearInterval(timer);
  };
  const look = async () => {
    if (stopped || out || document.visibilityState !== "visible") return;
    out = true;
    try {
      const status = await lookAtMarking(id);
      refused = 0;
      if (status === "final") stop();
      else if (!over()) onRunning?.();
    } catch (error) {
      // No answer says nothing of the marking.
      if (!(error instanceof NoAnswer) && !over() && ++refused >= REFUSALS) {
        stop();
        onFailed();
      }
    }
    out = false;
  };
  const timer = setInterval(() => void look(), LOOK_MS);
  void look();
  return stop;
}

// Whether the result with this id is being marked now, for a screen that asks
// for no marking. No id, for a result that waits for none.
export function useBeingMarked(id: string | undefined): boolean {
  const online = useOnline();
  const [seen, setSeen] = useState<string>();
  useEffect(() => {
    if (!id || !online) return;
    return follow(id, 0, {
      onRunning: () => {
        setSeen(id);
      },
      onFailed: () => {
        setSeen(undefined);
      },
    });
  }, [id, online]);
  return id !== undefined && online && (seen === id || running.has(id));
}
