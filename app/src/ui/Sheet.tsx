import { useId, type ReactNode } from "react";
import { Dialog } from "./Dialog";
import styles from "./Dialog.module.css";

// A panel from the bottom of the screen. Show it to open it.
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const heading = useId();
  return (
    <Dialog
      labelledBy={heading}
      look="sheet"
      onClose={onClose}
      head={
        <div className={styles.head}>
          <h2 id={heading} className={styles.title}>
            {title}
          </h2>
          <button
            type="button"
            className={styles.close}
            aria-label="Close"
            onClick={onClose}
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              className={styles.cross}
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      }
    >
      {children}
    </Dialog>
  );
}
