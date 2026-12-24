import { useId, type ReactNode } from "react";
import { CloseButton } from "./CloseButton";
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
          <CloseButton
            label="Close"
            className={styles.close}
            onClick={onClose}
          />
        </div>
      }
    >
      {children}
    </Dialog>
  );
}
