import { useId, type ReactNode } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import styles from "./Dialog.module.css";
import { useSettled } from "./press";

// Asks before something is done. Show it to open it. A dangerous one does not
// close on a tap beside it, and its answer takes no press that began before it
// could be read, so that a stray tap answers nothing.
export function ConfirmDialog({
  title,
  confirmLabel,
  danger = false,
  confirmDisabled = false,
  busy = false,
  onConfirm,
  onCancel,
  children,
}: {
  // May hold a picture beside its words.
  title: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  // Until what the children ask for is given.
  confirmDisabled?: boolean;
  // While what was confirmed runs.
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  // What will happen.
  children: ReactNode;
}) {
  const heading = useId();
  const settled = useSettled();
  return (
    <Dialog
      labelledBy={heading}
      look="card"
      dismissible={!danger}
      busy={busy}
      onClose={onCancel}
      head={
        <h2 id={heading} className={styles.title}>
          {title}
        </h2>
      }
      foot={
        <>
          {/* Always there, so that what is put in it is heard. */}
          <p
            role="status"
            tabIndex={-1}
            className={styles.working}
            data-working
          >
            {busy ? "Working…" : ""}
          </p>
          <div className={styles.answers}>
            <Button variant="neutral" disabled={busy} onClick={onCancel}>
              Cancel
            </Button>
            <Button
              variant={danger ? "danger" : "primary"}
              disabled={busy || confirmDisabled}
              onPress={settled.press}
              onClick={(clicks) => {
                if (!danger || settled.counts(clicks)) onConfirm();
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
