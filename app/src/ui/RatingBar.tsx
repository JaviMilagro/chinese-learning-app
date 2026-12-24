import { formatDays, type Rating } from "../lib/srs";
import { ratingTone, toneVariables } from "../lib/theme";
import { RATINGS } from "./ratings";
import styles from "./RatingBar.module.css";

// How well the learner knew it, and when each answer brings the item back.
export function RatingBar({
  days,
  onRate,
}: {
  days: Record<Rating, number>;
  onRate: (rating: Rating) => void;
}) {
  return (
    <div className={styles.bar} role="group" aria-label="Rate your answer">
      {(Object.keys(RATINGS) as Rating[]).map((rating) => (
        <button
          key={rating}
          type="button"
          className={styles.rating}
          style={toneVariables(ratingTone[rating])}
          onClick={() => {
            onRate(rating);
          }}
        >
          <span className={styles.name}>{RATINGS[rating]}</span>{" "}
          <span className={styles.when}>{formatDays(days[rating])}</span>
        </button>
      ))}
    </div>
  );
}
