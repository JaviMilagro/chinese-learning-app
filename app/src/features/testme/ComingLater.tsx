import { COMING_LATER } from "../../lib/format";
import { hasSpeakingTest } from "../../lib/levels";
import styles from "./hub.module.css";

const Note = ({ text }: { text: string }) => (
  <section className={styles.card}>
    <p className={styles.quiet}>{text}</p>
  </section>
);

// Stands for the Mock tab, another feature's, in this one's tests.
export const ComingLater = () => <Note text={COMING_LATER} />;

// The Speaking tab, until then.
export const SpeakingLater = ({ level }: { level: number }) => (
  <Note
    text={
      hasSpeakingTest(level)
        ? COMING_LATER
        : "There is no speaking test at HSK 1 and 2. See HSK Mock."
    }
  />
);
