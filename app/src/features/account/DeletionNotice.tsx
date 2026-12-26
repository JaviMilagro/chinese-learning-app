// What became of a deletion whose dialog is gone.

import { useEffect, useRef } from "react";
import { Button } from "../../ui/Button";
import { focusScreenHeading } from "../../ui/focus";
import { dismissDeletion, FAILED, useDeletion, useWatched } from "./deletion";
import styles from "./profile.module.css";

// Takes the focus as it appears, so that it is read and Dismiss is next
// (docs/contracts/app.md, Screens).
function Told({ children }: { children: string }) {
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    notice.current?.focus();
  }, []);
  return (
    <div role="alert" tabIndex={-1} ref={notice} className={styles.notice}>
      <p>{children}</p>
      <Button
        variant="neutral"
        onClick={() => {
          dismissDeletion();
          focusScreenHeading();
        }}
      >
        Dismiss
      </Button>
    </div>
  );
}

export function DeletionNotice() {
  const attempt = useDeletion();
  const watched = useWatched();
  if (!attempt?.failed || watched) return null;
  return <Told>{FAILED[attempt.failed]}</Told>;
}
