import type { ReactNode } from "react";
import styles from "./profile.module.css";

// A line of the profile's list that opens something.
export function Row({
  onOpen,
  children,
}: {
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={styles.row}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      {children}
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </button>
  );
}
