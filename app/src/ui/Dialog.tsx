import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import styles from "./Dialog.module.css";
import { focusScreenHeading, focusUnread } from "./focus";
import { swallowSecondClick, useSettled } from "./press";

// The browser's own modal dialog, over a scrim: nothing behind it can be
// reached, and Escape asks to close it. It is open for as long as it is shown,
// and gives the focus back to what had it. The head and the foot stay in view
// and what is between them scrolls.
export function Dialog({
  labelledBy,
  look,
  middle = false,
  dismissible = true,
  busy = false,
  onClose,
  head,
  foot,
  children,
}: {
  labelledBy: string;
  look: "sheet" | "card";
  // In the middle of the screen, not at its foot.
  middle?: boolean;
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
      if (look === "sheet") swallowSecondClick();
      element?.close();
      if (opener instanceof HTMLElement) opener.focus();
      // Once the screen has settled: the opener may have gone with the change.
      queueMicrotask(() => {
        if (focusUnread()) return;
        if (document.activeElement === document.body) focusScreenHeading();
      });
    };
  }, [look]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    // A browser closed it while the screen still shows it. It comes back on
    // top, so what was open inside it is raised above it again.
    if (!element.open) {
      element.showModal();
      for (const inner of element.querySelectorAll("dialog")) {
        inner.close();
        inner.showModal();
      }
    }
    const scrolls = body.current;
    if (scrolls && scrolls.scrollHeight > scrolls.clientHeight)
      scrolls.tabIndex = 0;
    // The first control of the dialog on top: a browser may pick the panel. A
    // heading marked `data-first` comes before them. While busy there is none,
    // and the line that says so takes the focus.
    const top =
      Array.from(element.querySelectorAll("dialog")).at(-1) ?? element;
    top
      .querySelector<HTMLElement>(
        "busy" in top.dataset
          ? "[data-working]"
          : "[data-first], button:enabled, input:enabled, select:enabled, a",
      )
      ?.focus();
  }, [busy, reopened]);

  // A dialog inside this one answers for itself.
  const own = (event: SyntheticEvent) => event.target === event.currentTarget;
  // Also while one inside runs: closing this one would take it along.
  const held = () =>
    busy || Boolean(dialog.current?.querySelector("dialog[data-busy]"));

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the tap on the scrim; Escape and the close button are the keyboard's way
    <dialog
      ref={dialog}
      className={`${String(styles.scrim)} ${middle ? String(styles.middle) : ""}`}
      aria-modal="true"
      aria-labelledby={labelledBy}
      data-busy={busy || undefined}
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
        if (dismissible && !held()) onClose();
      }}
      onCancel={(event) => {
        if (!own(event)) return;
        event.preventDefault();
        // One that cannot be prevented closes it, and is heard there.
        if (event.cancelable && !held()) onClose();
      }}
      // A browser may close it without asking, after a second Escape.
      onClose={(event) => {
        if (!own(event) || dialog.current?.open) return;
        if (!held()) onClose();
        setReopened((times) => times + 1);
      }}
    >
      <div className={styles[look]}>
        {head}
        {/* A sheet comes up under the finger that opened it: what is in it takes
            no press that began before it could be read, such as the second tap
            of a double tap. A key (no click count) is not held back. */}
        <div
          ref={body}
          className={styles.body}
          data-scroller
          onPointerDownCapture={look === "sheet" ? settled.press : undefined}
          onClickCapture={(event) => {
            if (look !== "sheet" || event.detail === 0) return;
            if (settled.counts(1)) return;
            event.preventDefault();
            event.stopPropagation();
          }}
        >
          {children}
        </div>
        {foot}
      </div>
    </dialog>
  );
}
