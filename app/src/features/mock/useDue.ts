// The seconds left to a deadline of the mock, which the session is told of when
// it has passed.

import { useEffect } from "react";
import { useCountdown } from "../../lib/countdown";
import type { Paper } from "./paper";
import { catchUp, type Session } from "./session";

export function useDue(
  paper: Paper,
  change: (to: (session: Session) => Session) => void,
  // Null where nothing runs out.
  deadline: number | null,
  // All there is from its start.
  seconds: number,
): number {
  const left = useCountdown(deadline ?? Number.MAX_SAFE_INTEGER);
  // Also with more left than there ever was: the clock was set back.
  const due = deadline !== null && (left === 0 || left > seconds);
  useEffect(() => {
    if (due) change((now) => catchUp(paper, now, Date.now()));
  }, [due, paper, change]);
  return left;
}
