// What both headers share: the back button, the text beside it and the control
// on the right.

import type { ReactNode } from "react";
import styles from "./Header.module.css";

export interface HeaderProps {
  backLabel: string;
  // Given how many clicks in a row this is.
  onBack: (clicks: number) => void;
  trailing?: ReactNode;
}

export function HeaderRow({
  backLabel,
  onBack,
  trailing,
  children,
}: HeaderProps & { children: ReactNode }) {
  return (
    <header className={styles.header}>
      <button
        type="button"
        className={styles.back}
        aria-label={backLabel}
        onClick={(event) => {
          onBack(event.detail);
        }}
      >
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          className={styles.chevron}
        >
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <div className={styles.middle}>{children}</div>
      {trailing}
    </header>
  );
}
