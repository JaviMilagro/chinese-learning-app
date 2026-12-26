// The strokes of a character in order, each step adding one (docs/writing.md §7).

import { plural } from "../lib/format";
import styles from "./StrokeOrderStrip.module.css";

export function StrokeOrderStrip({
  strokes,
  done,
}: {
  strokes: readonly string[];
  // How many are written.
  done: number;
}) {
  const n = strokes.length;
  const columns = Math.min(8, n > 8 ? Math.ceil(n / 2) : Math.max(5, n));
  return (
    <div className={styles.all}>
      <span aria-hidden="true" className={styles.caption}>
        Stroke order · {plural(n, "stroke")}
      </span>
      <div
        className={styles.strip}
        style={{ gridTemplateColumns: `repeat(${String(columns)}, 1fr)` }}
        role="img"
        aria-label={`Stroke order, step by step: ${plural(n, "stroke")}`}
      >
        {strokes.map((_, step) => (
          <span
            key={step}
            className={styles.step}
            data-state={
              step < done ? "done" : step === done ? "next" : "to come"
            }
          >
            {/* The data's own space: upwards from a baseline at 900. */}
            <svg viewBox="0 0 1024 1024">
              <g transform="translate(0 900) scale(1 -1)">
                {strokes.slice(0, step + 1).map((d, i) => (
                  <path key={i} d={d} data-new={i === step} />
                ))}
              </g>
            </svg>
            {step + 1}
          </span>
        ))}
      </div>
    </div>
  );
}
