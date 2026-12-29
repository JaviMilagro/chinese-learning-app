// A tone's contour on the five lines of its pitch, 5 at the top
// (docs/vocabulary.md 5.7). It is a picture: what names it says which tone.

import styles from "./games.module.css";

const LINES = [9, 19, 29, 39, 49];
const CONTOURS: Readonly<Record<number, string>> = {
  1: "M12 9H80",
  2: "M12 30C34 28 58 19 80 9",
  3: "M12 38C22 45 32 49 43 48C57 47 68 34 80 22",
  4: "M12 9C34 16 60 33 80 49",
};

// Without a tone, the lines alone. `drawn` draws the contour as it appears.
export function ToneShape({
  tone,
  drawn = false,
}: {
  tone?: number | undefined;
  drawn?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 92 58"
      className={drawn ? styles.drawn : styles.shape}
    >
      {LINES.map((y) => (
        <path key={y} className={styles.line} d={`M6 ${String(y)}H86`} />
      ))}
      {tone !== undefined && (
        <path className={styles.contour} pathLength={1} d={CONTOURS[tone]} />
      )}
    </svg>
  );
}
