import { useLayoutEffect, useState } from "react";
import { SLOW_RATE, useAudio } from "../lib/audio";
import { rate } from "../lib/format";
import styles from "./AudioButton.module.css";

// Also drawn by screens with a play button of their own.
export const ICONS = {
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
  couldNot = false,
  autoPlay = false,
}: {
  src: string;
  // What is heard, such as "学 xué".
  label: string;
  slow?: boolean;
  // The clip was tried, by what plays it on its own, and could not be played.
  // Read as the button appears: give it another key to tell it again.
  couldNot?: boolean;
  // Plays as it appears. Where the browser wants a tap first, the button
  // waits for one.
  autoPlay?: boolean;
} & ( // The round button of a list row, without words. It has one size.
  | { compact: true; small?: never }
  // Small: beside a sentence or an answer rather than under the word.
  | { compact?: false; small?: boolean }
)) {
  // Another `src` is another clip: the old one does not sound on under its name.
  const { playing, broken, play, stop } = useAudio(src);
  // The clip that could not be played. Another one starts clean.
  const [failure, setFailure] = useState(couldNot ? src : undefined);
  const failed = failure === src;
  // Its file can still break half way, when play() has long answered.
  if (broken && !failed) setFailure(src);
  const rest = slow ? `${rate(SLOW_RATE)} Slow` : "Listen";
  const words = playing ? "Playing…" : rest;
  const name = compact
    ? `Play ${slow ? `at ${rate(SLOW_RATE)} ` : ""}${label}`
    : `${words}: ${label}`;

  const speed = slow ? SLOW_RATE : 1;
  // Before the screen is painted: the tap that brought the button still counts.
  useLayoutEffect(() => {
    if (!autoPlay) return;
    void play(src, { rate: speed }).then((result) => {
      if (result === "failed") setFailure(src);
    });
  }, [autoPlay, play, src, speed]);

  async function toggle() {
    if (playing) {
      stop();
      return;
    }
    setFailure(undefined);
    const result = await play(src, { rate: speed });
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
