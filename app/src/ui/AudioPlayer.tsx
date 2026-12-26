// The controls of a clip: a segment for each line, play or pause, the speed and
// the line again (docs/listening.md §3, §8).

import { SLOW_RATE } from "../lib/audio";
import { duration as time, rate } from "../lib/format";
import styles from "./AudioPlayer.module.css";
import type { ClipPlayer } from "./useClipPlayer";

const ICONS = {
  play: "M8 5.5v13l11-6.5-11-6.5z",
  pause: "M6 5h4.5v14H6zM13.5 5H18v14h-4.5z",
};

function words(player: ClipPlayer): string {
  const { exam, state, slow, line } = player;
  const { phase, play, plays, quiet } = exam;
  // In the status line's own place, so that nothing moves.
  if (player.waiting) return "Loading…";
  if (player.locked) {
    const of = `${String(play)} of ${String(plays)}`;
    if (phase === "playing") return `Playing… ${of}`;
    if (phase === "quiet")
      return `Pause before play ${of} · ${String(quiet)} s`;
    if (phase === "interrupted") return "Interrupted · tap play to go on";
    if (phase === "failed") return "Could not play · tap play to try again";
    return `Tap play · plays ${plays === 1 ? "once" : "twice"}, no pause`;
  }
  if (player.failed) return "Could not play · tap play to try again";
  if (state === "playing") return `Playing… · ${rate(slow ? SLOW_RATE : 1)}`;
  if (player.picked) return `Line ${String(line + 1)}`;
  if (state === "paused") return "Paused";
  if (state === "ended") return "Clip finished";
  if (player.examOn)
    return `${String(plays)} of ${String(plays)} played · answer now`;
  return "Ready to play";
}

function playName({ locked, state, exam }: ClipPlayer): string {
  if (!locked) return state === "playing" ? "Pause clip" : "Play clip";
  if (exam.phase === "interrupted") return "Go on with the clip";
  if (exam.phase === "playing" || exam.phase === "quiet")
    return "Playing in exam conditions, no pause";
  return "Start exam playback";
}

export function AudioPlayer({ player }: { player: ClipPlayer }) {
  const { lines, locked, slow, exam } = player;
  const playing = player.state === "playing";
  const busy = locked && (exam.phase === "playing" || exam.phase === "quiet");
  // docs/listening.md §4.3: slow speech takes longer.
  const shown = (seconds: number) => time(seconds / (slow ? SLOW_RATE : 1));
  const total = lines.reduce((sum, { bars }) => sum + bars.length, 0);
  const heard = player.duration ? player.position / player.duration : 0;
  const before = (index: number) =>
    lines.slice(0, index).reduce((sum, { bars }) => sum + bars.length, 0);
  return (
    <div className={styles.player}>
      <div role="group" aria-label="Lines of the clip" className={styles.lines}>
        {lines.map((line, index) => (
          <button
            key={line.startSec}
            type="button"
            className={styles.line}
            disabled={locked}
            aria-current={index === player.line}
            aria-label={`Line ${String(index + 1)} of ${String(lines.length)}${locked ? ", locked in exam conditions" : `, at ${shown(line.startSec)}`}`}
            onClick={() => {
              player.seek(index);
            }}
          >
            {line.bars.map((height, bar) => (
              <span
                key={bar}
                aria-hidden="true"
                className={styles.bar}
                data-heard={(before(index) + bar) / total < heard || undefined}
                style={{ height }}
              />
            ))}
          </button>
        ))}
      </div>
      <div className={styles.times}>
        <span>{shown(player.position)}</span>
        <span role="status" className={styles.status}>
          {words(player)}
        </span>
        <span>{shown(player.duration)}</span>
      </div>
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.side}
          disabled={locked}
          aria-pressed={slow}
          aria-label={`Slow speed, ${rate(SLOW_RATE)}`}
          onClick={player.toggleSpeed}
        >
          {rate(slow ? SLOW_RATE : 1)}
        </button>
        <button
          type="button"
          className={styles.play}
          // Not disabled, which would drop the focus to the page.
          aria-disabled={busy || undefined}
          aria-label={playName(player)}
          onClick={(event) => {
            // The second tap of a double tap would pause it again.
            if (event.detail <= 1) player.toggle();
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d={ICONS[playing ? "pause" : "play"]} />
          </svg>
        </button>
        <button
          type="button"
          className={styles.side}
          disabled={locked}
          aria-label="Line: hear the current or previous line again"
          onClick={player.replayLine}
        >
          Line
        </button>
      </div>
    </div>
  );
}
