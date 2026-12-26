import { useEffect, useState } from "react";
import { SLOW_RATE, tellIfOffline, useAudio } from "../lib/audio";
import { rate } from "../lib/format";
import styles from "./AudioButton.module.css";

const ICONS = {
  speaker: "M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7",
  slow: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7v5l3 2",
  failed: "M4 9v6h4l5 4V5L8 9H4zM16 9l6 6M22 9l-6 6",
};

// Plays one clip, or stops it. A clip that cannot be played says so in the
// icon and the name, and can be tried again.
export function AudioButton({
  src,
  label,
  slow = false,
  compact = false,
  small = false,
}: {
  src: string;
  // What is heard, such as "学 xué".
  label: string;
  slow?: boolean;
} & ( // The round button of a list row, without words. It has one size.
  | { compact: true; small?: never }
  // Small: beside a sentence or an answer rather than under the word.
  | { compact?: false; small?: boolean }
)) {
  // Another `src` is another clip: the old one does not sound on under its name.
  const { playing, broken, play, stop } = useAudio(src);
  // The clip that could not be played. Another one starts clean.
  const [failure, setFailure] = useState<string>();
  const failed = failure === src;
  // The clip that was heard to start, until it is stopped: its file can still
  // break half way, when play() has long answered.
  const [started, setStarted] = useState<string>();
  const cutOff = broken && started === src;
  if (cutOff && !failed) setFailure(src);
  useEffect(() => {
    if (cutOff) tellIfOffline();
  }, [cutOff]);
  const rest = slow ? `${rate(SLOW_RATE)} Slow` : "Listen";
  const words = playing ? "Playing…" : rest;
  const name = compact
    ? `Play ${slow ? `at ${rate(SLOW_RATE)} ` : ""}${label}`
    : `${words}: ${label}`;

  async function toggle() {
    setStarted(undefined);
    if (playing) {
      stop();
      return;
    }
    setFailure(undefined);
    const result = await play(src, { rate: slow ? SLOW_RATE : 1 });
    if (result === "played") setStarted(src);
    if (result === "failed" || result === "blocked") setFailure(src);
  }

  return (
    <button
      type="button"
      className={
        compact
          ? slow
            ? styles.round
            : styles.row
          : `${String(styles.pill)} ${String(slow ? styles.slow : "")} ${String(small ? styles.small : "")}`
      }
      aria-label={failed ? `${name} (could not play)` : name}
      aria-pressed={playing}
      onClick={() => void toggle()}
    >
      {/* The small slow button says its speed instead of drawing it. */}
      {compact && slow && !failed ? (
        rate(SLOW_RATE)
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.icon}>
          <path d={ICONS[failed ? "failed" : slow ? "slow" : "speaker"]} />
        </svg>
      )}
      {!compact && words}
    </button>
  );
}
