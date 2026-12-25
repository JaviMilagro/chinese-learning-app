import { useEffect } from "react";
import { onClipUnavailableOffline } from "../lib/audio";
import styles from "./AudioNotice.module.css";
import { useToast } from "./Toast";

// docs/vocabulary.md 9.5: one notice for the whole app, whichever part played
// the clip.
export function AudioNotice() {
  const [toast, say] = useToast("log");
  useEffect(
    () =>
      onClipUnavailableOffline(() => {
        say("Audio unavailable offline");
      }),
    [say],
  );
  return <div className={styles.notice}>{toast}</div>;
}
