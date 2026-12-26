import { COMING_LATER } from "../../lib/format";
import styles from "./hub.module.css";

// The Mock and Speaking tabs, until their features bring them.
export function ComingLater() {
  return (
    <section className={styles.card}>
      <p className={styles.quiet}>{COMING_LATER}</p>
    </section>
  );
}
