// The play or pause button of a clip.

import styles from "./PlayButton.module.css";

const ICONS = {
  play: "M8 5.5v13l11-6.5-11-6.5z",
  pause: "M6 5h4.5v14H6zM13.5 5H18v14h-4.5z",
};

export function PlayButton({
  label,
  playing,
  busy = false,
  small = false,
  onPlay,
}: {
  label: string;
  playing: boolean;
  // Nothing to tap for now.
  busy?: boolean;
  small?: boolean;
  onPlay: () => void;
}) {
  return (
    <button
      type="button"
      className={`${String(styles.play)} ${small ? String(styles.small) : ""}`}
      // Not disabled, which would drop the focus to the page.
      aria-disabled={busy || undefined}
      aria-label={label}
      onClick={(event) => {
        // The second tap of a double tap would pause it again.
        if (event.detail <= 1) onPlay();
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d={ICONS[playing ? "pause" : "play"]} />
      </svg>
    </button>
  );
}
