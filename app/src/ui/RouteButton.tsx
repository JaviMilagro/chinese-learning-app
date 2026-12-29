import styles from "./RouteButton.module.css";
import { tapCounts } from "../lib/once";

const LABELS = {
  vocabulary: ["Save to Vocabulary", "Saved to Vocabulary"],
  writing: ["Add to Writing", "Added to Writing"],
  retest: ["Add to Retest", "Added to Retest"],
} as const;

// Where a missed question goes (docs/test-me.md §5.4). One way: once it is
// there, the button says so and does nothing.
export function RouteButton({
  dest,
  sent,
  what,
  onSend,
}: {
  dest: keyof typeof LABELS;
  sent: boolean;
  // Which question, where several such buttons are on one screen.
  what?: string;
  onSend: () => void;
}) {
  const label = LABELS[dest][sent ? 1 : 0];
  return (
    <button
      type="button"
      className={styles.route}
      aria-label={what ? `${label}: ${what}` : undefined}
      // Not `disabled`, which would drop the focus.
      aria-disabled={sent}
      onClick={(event) => {
        // The second click of a double tap on what was here before.
        if (!sent && tapCounts(event.detail)) onSend();
      }}
    >
      {sent && <span aria-hidden="true">✓ </span>}
      {label}
    </button>
  );
}
