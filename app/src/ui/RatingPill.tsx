import { capitalize } from "../lib/format";
import { formatDays, type Rating } from "../lib/srs";
import { ratingTone, toneVariables } from "../lib/theme";
import styles from "./Tag.module.css";

// When an item comes back, in the colour of the answer it was given.
export function RatingPill({ rating, days }: { rating: Rating; days: number }) {
  return (
    <span className={styles.tone} style={toneVariables(ratingTone[rating])}>
      {capitalize(formatDays(days))}
    </span>
  );
}
