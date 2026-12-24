import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import styles from "./Dialog.module.css";
import { focusScreenHeading } from "./focus";
import { useSettled } from "./press";

// The browser's own modal dialog, over a scrim: nothing behind it can be
// reached, and Escape asks to close it. It is open for as long as it is shown,
// and gives the focus back to what had it. The head and the foot stay in view
// and what is between them scrolls.
export function Dialog({
  labelledBy,
  look,
  dismissible = true,
  busy = false,
  onClose,
  head,
  foot,
  children,
}: {
  labelledBy: string;
  look: "sheet" | "card";
  // Whether a tap on the scrim closes it.
  dismissible?: boolean;
  // Nothing closes it while something runs.
  busy?: boolean;
  onClose: () => void;
  head: ReactNode;
  foot?: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // A press must begin and end on the scrim: a drag is not a tap on it.
  const scrim = useRef({ down: false, up: false });
  const settled = useSettled();
  const [reopened, setReopened] = useState(0);

  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (opener instanceof HTMLElement) opener.focus();
      // Once the screen has settled: the opener may have gone with the change.
      queueMicrotask(() => {
        if (document.activeElement === document.body) focusScreenHeading();
      });
    };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    // A browser closed it while the screen still shows it.
    if (!element.open) element.showModal();
    const scrolls = body.current;
    if (scrolls && scrolls.scrollHeight > scrolls.clientHeight)
      scrolls.tabIndex = 0;
    // The first control: a browser may pick the panel. While busy there is none,
    // and the word that says so takes the focus.
    element
      .querySelector<HTMLElement>(
        busy
          ? "[role=status]"
          : "button:enabled, input:enabled, select:enabled, a",
      )
      ?.focus();
  }, [busy, reopened]);

  // A dialog inside this one answers for itself.
  const own = (event: SyntheticEvent) => event.target === event.currentTarget;

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the tap on the scrim; Escape and the close button are the keyboard's way
    <dialog
      ref={dialog}
      className={styles.scrim}
      aria-modal="true"
      aria-labelledby={labelledBy}
      onPointerDown={(event: PointerEvent) => {
        scrim.current = { down: own(event), up: false };
        if (own(event)) settled.press();
      }}
      onPointerUp={(event: PointerEvent) => {
        scrim.current.up = own(event);
      }}
      onClick={(event) => {
        const { down, up } = scrim.current;
        if (!own(event) || !down || !up || !settled.counts(event.detail))
          return;
        if (dismissible && !busy) onClose();
      }}
      onCancel={(event) => {
        if (!own(event)) return;
        event.preventDefault();
        // One that cannot be prevented closes it, and is heard there.
        if (event.cancelable && !busy) onClose();
      }}
      // A browser may close it without asking, after a second Escape.
      onClose={(event) => {
        if (!own(event) || dialog.current?.open) return;
        if (!busy) onClose();
        setReopened((times) => times + 1);
      }}
    >
      <div className={styles[look]}>
        {head}
        <div ref={body} className={styles.body}>
          {children}
        </div>
        {foot}
      </div>
    </dialog>
  );
}
