import { formatDays, type Rating } from "../lib/srs";
import { ratingTone, toneVariables } from "../lib/theme";
import styles from "./RatingBar.module.css";

const RATINGS: Record<Rating, string> = {
  again: "Again",
  hard: "Hard",
  good: "Good",
  easy: "Easy",
};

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
          // One gesture rates one card, also when the bar stays for the next:
          // neither a held key nor the second click of a double tap counts.
          onKeyDown={(event) => {
            if (event.repeat) event.preventDefault();
          }}
          onClick={(event) => {
            if (event.detail < 2) onRate(rating);
          }}
        >
          <span className={styles.name}>{RATINGS[rating]}</span>{" "}
          <span className={styles.when}>{formatDays(days[rating])}</span>
        </button>
      ))}
    </div>
  );
}
