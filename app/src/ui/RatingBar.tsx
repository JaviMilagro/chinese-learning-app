import { capitalize } from "../lib/format";
import { formatDays, type Rating } from "../lib/srs";
import { ratingTone, toneVariables } from "../lib/theme";
import { tapCounts } from "../lib/once";
import styles from "./RatingBar.module.css";

// In the order they are shown.
export const RATINGS: readonly Rating[] = ["again", "hard", "good", "easy"];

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
      {RATINGS.map((rating) => (
        <button
          key={rating}
          type="button"
          className={styles.rating}
          style={toneVariables(ratingTone[rating])}
          // One gesture rates one card, also when the bar stays for the next:
          // neither a held key nor the second click of a double tap counts.
          onKeyDown={(event) => {
            const activates = event.key === "Enter" || event.key === " ";
            if (event.repeat && activates) event.preventDefault();
          }}
          onClick={(event) => {
            if (tapCounts(event.detail)) onRate(rating);
          }}
        >
          <span className={styles.name}>{capitalize(rating)}</span>{" "}
          <span>{capitalize(formatDays(days[rating]))}</span>
        </button>
      ))}
    </div>
  );
}
