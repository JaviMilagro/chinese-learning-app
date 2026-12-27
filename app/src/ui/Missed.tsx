// What the two lists of missed questions have in common, a quiz's and a mock's.

import { plural } from "../lib/format";
import { Button } from "./Button";
import styles from "./Missed.module.css";

// The missed questions that the content no longer has.
export function Unavailable({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <p className={styles.gone}>
      {plural(count, "question")} {count === 1 ? "is" : "are"} no longer
      available.
    </p>
  );
}

// The one button that saves all there is left to save.
export function SaveAll({
  left,
  label,
  done,
  onSave,
}: {
  left: number;
  label: string;
  // Said when nothing is left.
  done: string;
  onSave: () => void;
}) {
  return (
    // Of the Dock's list, so that it is kept above the docked buttons.
    <div className={styles.all}>
      <Button
        variant="secondary"
        // Not `disabled`, which would drop the focus.
        unavailable={left === 0}
        onClick={(clicks) => {
          if (clicks < 2 && left > 0) onSave();
        }}
      >
        {left > 0 ? label : done}
      </Button>
    </div>
  );
}
