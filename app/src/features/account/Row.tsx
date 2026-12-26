import type { ReactNode } from "react";
import { Link } from "react-router";
import styles from "./profile.module.css";

const chevron = (
  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

// A line of the profile's list that leads to another screen.
export function LinkRow({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={styles.row}>
      {children}
      {chevron}
    </Link>
  );
}

// A line of the profile's list that opens something.
export function Row({
  onOpen,
  danger = false,
  children,
}: {
  onOpen: () => void;
  // What cannot be undone is red.
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`${String(styles.row)} ${danger ? String(styles.danger) : ""}`}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      {children}
      {chevron}
    </button>
  );
}
