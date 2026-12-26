import { COMING_LATER } from "../../lib/format";
import { byId } from "../../lib/levels";
import styles from "./hub.module.css";

const Note = ({ text }: { text: string }) => (
  <section className={styles.card}>
    <p className={styles.quiet}>{text}</p>
  </section>
);

// The Mock tab, until its feature brings it.
export const ComingLater = () => <Note text={COMING_LATER} />;

// The Speaking tab, until then: HSK 1 and 2 have no speaking test
// (docs/test-me.md §1).
export const SpeakingLater = ({ level }: { level: number }) => (
  <Note
    text={
      byId(level).exam.speaking === null
        ? "There is no speaking test at HSK 1 and 2. See HSK Mock."
        : COMING_LATER
    }
  />
);
