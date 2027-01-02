// design/Profile: deleting the account is asked for with a word typed out
// (docs/account.md §8, Deleting an account).

import { useEffect, useState } from "react";
import { useWaking, WAKING } from "../../data/open";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { useMessage } from "../../ui/focus";
import {
  deleteAccount,
  dismissDeletion,
  FAILED,
  useDeletion,
  watchDeletion,
} from "./deletion";
import styles from "./profile.module.css";
import { useOnline } from "../../ui/useOnline";

const WORD = "DELETE";

export function DeleteDialog({ onClose }: { onClose: () => void }) {
  const online = useOnline();
  const [typed, setTyped] = useState("");
  const attempt = useDeletion();
  const busy = attempt !== null && attempt.failed === null;
  const failed = attempt?.failed ?? null;
  const waking = useWaking(busy);
  const [message, say] = useMessage();
  useEffect(watchDeletion, []);
  useEffect(() => {
    say(failed && FAILED[failed]);
  }, [failed, say]);

  return (
    <ConfirmDialog
      title={
        <span className={styles.asking}>
          <span aria-hidden="true" className={styles.triangle}>
            <svg viewBox="0 0 24 24">
              <path d="M12 9v4M12 17h.01" />
              <path d="M10.3 3.6L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0z" />
            </svg>
          </span>
          Delete your account?
        </span>
      }
      confirmLabel={attempt?.again || failed ? "Retry" : "Delete forever"}
      danger
      busy={busy}
      confirmDisabled={
        typed.normalize("NFKC").trim().toUpperCase() !== WORD || !online
      }
      onConfirm={() => void deleteAccount()}
      onCancel={() => {
        dismissDeletion();
        onClose();
      }}
    >
      <div className={styles.deletion}>
        <p className={styles.warning}>This cannot be undone</p>
        <p>
          This permanently deletes your profile, HSK level, all word and
          character review history, saved words and test results. Signing in
          again later will start fresh.
        </p>
        {!online && (
          <p role="status">
            Connect to the internet to permanently delete your account.
          </p>
        )}
        {busy && waking && <p role="status">{WAKING}</p>}
        {message}
        <label className={styles.field}>
          <span>
            Type <strong className={styles.word}>{WORD}</strong> to confirm
          </span>
          <input
            className={styles.input}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder={WORD}
            disabled={busy}
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
          />
        </label>
      </div>
    </ConfirmDialog>
  );
}
