import type { Rating } from "../lib/srs";
import { ratingTone, toneVariables } from "../lib/theme";
import { RATINGS } from "./ratings";
import styles from "./Tag.module.css";

export function RatingPill({ rating }: { rating: Rating }) {
  return (
    <span className={styles.tone} style={toneVariables(ratingTone[rating])}>
      {RATINGS[rating]}
    </span>
  );
}
