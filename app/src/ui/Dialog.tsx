import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import styles from "./Dialog.module.css";

// The browser's own modal dialog, over a scrim: nothing behind it can be
// reached, and Escape asks to close it. It is open for as long as it is shown,
// and gives the focus back to what had it.
export function Dialog({
  labelledBy,
  look,
  dismissible = true,
  onClose,
  children,
}: {
  labelledBy: string;
  look: "sheet" | "card";
  // Whether a tap on the scrim closes it.
  dismissible?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // A drag that only ends on the scrim is not a tap on it.
  const pressedScrim = useRef(false);
  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    // The first control: a browser may pick the panel, when it scrolls.
    element?.querySelector<HTMLElement>("button, input, select, a")?.focus();
    return () => {
      element?.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the tap on the scrim; Escape and the close button are the keyboard's way
    <dialog
      ref={dialog}
      className={styles.scrim}
      aria-modal="true"
      aria-labelledby={labelledBy}
      onPointerDown={(event: PointerEvent) => {
        pressedScrim.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const onScrim = event.target === event.currentTarget;
        if (dismissible && onScrim && pressedScrim.current) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A browser may close it without asking, after a second Escape.
      onClose={() => {
        if (!dialog.current?.open) onClose();
      }}
    >
      <div className={styles[look]}>{children}</div>
    </dialog>
  );
}
