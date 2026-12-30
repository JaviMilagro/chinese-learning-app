// The controls of a clip: a segment for each line, play or pause, the speed and
// the line again (docs/listening.md §3, §8).

import { SLOW_RATE } from "../lib/audio";
import { duration as time, rate, times } from "../lib/format";
import styles from "./AudioPlayer.module.css";
import { COULD_NOT_PLAY, examPlayName, examWords, LOADING } from "./clipWords";
import { PlayButton } from "./PlayButton";
import type { ClipPlayer } from "./useClipPlayer";
import { useFollowCurrent } from "./useFollowCurrent";

function words(player: ClipPlayer): string {
  const { exam, state, slow, line } = player;
  const { plays } = exam;
  // In the status line's own place, so that nothing moves.
  if (player.waiting) return LOADING;
  if (player.locked) {
    return examWords(exam) ?? `Tap play · plays ${times(plays)}, no pause`;
  }
  if (player.failed) return COULD_NOT_PLAY;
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
  return examPlayName(exam);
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
  const follow = useFollowCurrent(
    player.line,
    playing || (locked && exam.phase === "playing"),
  );
  return (
    <div className={styles.player}>
      <div
        role="group"
        aria-label="Lines of the clip"
        className={styles.lines}
        {...follow.strip}
      >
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
              follow.ask();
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
        <PlayButton
          label={playName(player)}
          playing={playing}
          busy={busy}
          onPlay={player.toggle}
        />
        <button
          type="button"
          className={styles.side}
          disabled={locked}
          aria-label="Line: hear the current or previous line again"
          onClick={() => {
            player.replayLine();
            follow.ask();
          }}
        >
          Line
        </button>
      </div>
    </div>
  );
}
