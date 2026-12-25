import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CloseButton } from "./CloseButton";
import styles from "./Toast.module.css";

export const TOAST_MS = 6000;
// A long one has as long as it takes to read.
const MS_PER_CHARACTER = 80;

// A short notice that leaves by itself. Put the first value where it is to show
// and call the second with the words. It stays while the focus is in it or the
// pointer on it. Behind a dialog it is neither seen nor heard: a screen that
// shows one while a sheet is open is wrong.
// The app's own notice is a "log", so that a screen's status stays the only one.
export function useToast(role: "status" | "log" = "status") {
  const [said, setSaid] = useState<{ text: string | null; times: number }>({
    text: null,
    times: 0,
  });
  const [held, setHeld] = useState(false);
  const [rested, setRested] = useState(false);
  const cameFrom = useRef<HTMLElement>(null);
  const show = useCallback((text: string | null) => {
    // What held the last one is gone with it.
    if (text === null) {
      setHeld(false);
      setRested(false);
      cameFrom.current = null;
    }
    setSaid(({ times }) => ({ text, times: times + 1 }));
  }, []);

  useEffect(() => {
    if (said.text === null || held || rested) return;
    const time = Math.max(TOAST_MS, said.text.length * MS_PER_CHARACTER);
    const timer = setTimeout(show, time, null);
    return () => {
      clearTimeout(timer);
    };
  }, [said, held, rested, show]);

  function dismiss() {
    // The focus goes back to where it was, not to nothing.
    cameFrom.current?.focus();
    show(null);
  }

  // Always there, so that a screen reader hears what is put in it.
  const toast: ReactNode = (
    <div
      role={role}
      className={styles.region}
      onFocus={(event) => {
        setHeld(true);
        cameFrom.current =
          event.relatedTarget instanceof HTMLElement
            ? event.relatedTarget
            : null;
      }}
      onBlur={() => {
        setHeld(false);
      }}
    >
      {said.text !== null && (
        <div
          className={styles.toast}
          onPointerEnter={() => {
            setRested(true);
          }}
          onPointerLeave={() => {
            setRested(false);
          }}
        >
          {/* Keyed, so the same words twice are said twice. */}
          <span key={said.times} className={styles.text}>
            {said.text}
          </span>
          <CloseButton
            label="Dismiss notice"
            className={styles.dismiss}
            onClick={dismiss}
          />
        </div>
      )}
    </div>
  );
  return [toast, show] as const;
}
