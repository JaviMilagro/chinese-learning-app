import styles from "./Replay.module.css";

// The arrow of doing it again.
export function Replay() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.replay}>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  );
}
