import { useId, type ReactNode } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import styles from "./Dialog.module.css";

// Asks before something is done. Show it to open it. A dangerous one does not
// close on a tap beside it, so that a stray tap answers nothing.
export function ConfirmDialog({
  title,
  confirmLabel,
  danger = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  children,
}: {
  title: string;
  confirmLabel: string;
  danger?: boolean;
  // Until what the children ask for is given.
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  // What will happen.
  children: ReactNode;
}) {
  const heading = useId();
  return (
    <Dialog
      labelledBy={heading}
      look="card"
      dismissible={!danger}
      onClose={onCancel}
    >
      <h2 id={heading} className={styles.title}>
        {title}
      </h2>
      {children}
      <div className={styles.answers}>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          disabled={confirmDisabled}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
