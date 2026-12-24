import { capitalize } from "../lib/format";
import { formatDays, type Rating } from "../lib/srs";
import { ratingTone, toneVariables } from "../lib/theme";
import styles from "./Tag.module.css";

// When an item comes back, in the colour of the answer it was given. The answer
// is also said, as colour may not be its only sign.
export function RatingPill({ rating, days }: { rating: Rating; days: number }) {
  return (
    <span className={styles.tone} style={toneVariables(ratingTone[rating])}>
      <span className={styles.rating}>{capitalize(rating)}: </span>
      {capitalize(formatDays(days))}
    </span>
  );
}
