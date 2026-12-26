// Round again: what comes back to be practised. Each place draws it as its own.
import styles from "./Replay.module.css";

export function Replay({ className }: { className?: string | undefined }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={[styles.line, className].filter(Boolean).join(" ")}
    >
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  );
}
