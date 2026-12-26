// What became of a deletion whose dialog is gone.

import { Button } from "../../ui/Button";
import { dismissDeletion, FAILED, useDeletion, useWatched } from "./deletion";
import styles from "./profile.module.css";

export function DeletionNotice() {
  const attempt = useDeletion();
  const watched = useWatched();
  if (!attempt?.failed || watched) return null;
  return (
    <div role="alert" className={styles.notice}>
      <p>{FAILED[attempt.failed]}</p>
      <Button variant="neutral" onClick={dismissDeletion}>
        Dismiss
      </Button>
    </div>
  );
}
