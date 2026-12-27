// The time left of a section or a pause, from its one deadline
// (docs/test-me.md §6, docs/code-standards.md §1).

import { useCountdown } from "../lib/countdown";
import { duration } from "../lib/format";
import { statusTone, toneVariables } from "../lib/theme";
import styles from "./SectionTimer.module.css";

export function SectionTimer({
  deadline,
  warnings = [],
}: {
  deadline: number;
  // Seconds left from which it warns, and then more strongly.
  warnings?: readonly number[];
}) {
  const left = useCountdown(deadline);
  const passed = warnings.filter((from) => left <= from).length;
  const tone = [statusTone.due, statusTone.mistake][passed - 1];
  const reached = warnings[passed - 1];
  return (
    <>
      <span
        role="timer"
        aria-label="Time left"
        className={styles.timer}
        style={tone && toneVariables(tone)}
        data-warning={passed || undefined}
      >
        {duration(left)}
      </span>
      {/* A warning is read out once; the seconds are not. */}
      <span role="status" className={styles.said}>
        {reached !== undefined && `Under ${duration(reached)} left`}
      </span>
    </>
  );
}
