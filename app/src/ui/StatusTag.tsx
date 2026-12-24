import { capitalize } from "../lib/format";
import type { Status } from "../lib/srs";
import { statusTone, toneVariables } from "../lib/theme";
import styles from "./Tag.module.css";

export function StatusTag({ status }: { status: Status }) {
  return (
    <span className={styles.tone} style={toneVariables(statusTone[status])}>
      {capitalize(status)}
    </span>
  );
}
