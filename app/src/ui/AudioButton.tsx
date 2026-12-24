import { useState } from "react";
import { SLOW_RATE, useAudio } from "../lib/audio";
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
}: {
  src: string;
  // What is heard, such as "学 xué".
  label: string;
  slow?: boolean;
  // The round button of a list row, without words.
  compact?: boolean;
}) {
  const { playing, play, stop } = useAudio();
  const [failed, setFailed] = useState(false);
  const rest = slow ? `${String(SLOW_RATE)}× Slow` : "Listen";
  const words = playing ? "Playing…" : rest;
  const name = compact
    ? `Play ${slow ? "slowly " : ""}${label}`
    : `${words}: ${label}`;

  async function toggle() {
    if (playing) {
      stop();
      return;
    }
    setFailed(false);
    const result = await play(src, { rate: slow ? SLOW_RATE : 1 });
    setFailed(result === "failed" || result === "blocked");
  }

  return (
    <button
      type="button"
      className={compact ? styles.round : styles.pill}
      aria-label={failed ? `${name} (could not play)` : name}
      aria-pressed={playing}
      onClick={() => void toggle()}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
        <path d={ICONS[failed ? "failed" : slow ? "slow" : "speaker"]} />
      </svg>
      {!compact && words}
    </button>
  );
}
