import type { Status } from "../lib/srs";
import { statusTone, toneVariables } from "../lib/theme";
import styles from "./Tag.module.css";

const LABELS: Record<Status, string> = {
  new: "New",
  learning: "Learning",
  due: "Due",
  mistake: "Mistake",
  mastered: "Mastered",
};

export function StatusTag({ status }: { status: Status }) {
  return (
    <span className={styles.tone} style={toneVariables(statusTone[status])}>
      {LABELS[status]}
    </span>
  );
}
