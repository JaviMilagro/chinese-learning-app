// design/Profile: deleting the account is asked for with a word typed out
// (docs/account.md §8, Deleting an account).

import { useState } from "react";
import { ApiError } from "../../data/api";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { useMessage } from "../../ui/focus";
import { deleteAccount } from "./deletion";
import { useHeldBack } from "./useHeldBack";
import styles from "./profile.module.css";
import { useOnline } from "./useOnline";

const WORD = "DELETE";
// An answer can be lost after the account is gone: it is never said that
// deleting failed.
const UNKNOWN =
  "We could not confirm that your account was deleted. Try again.";
const SIGNED_OUT =
  "Your sign-in has ended, so we cannot tell whether your account was deleted. Sign out and sign in again to check.";

export function DeleteDialog({ onClose }: { onClose: () => void }) {
  const online = useOnline();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [message, say] = useMessage();
  // Back does what Cancel does (docs/account.md §8), which is off meanwhile.
  useHeldBack(busy);

  async function remove() {
    setBusy(true);
    say(null);
    try {
      await deleteAccount();
    } catch (error) {
      const ended = error instanceof ApiError && error.code === "not_signed_in";
      say(ended ? SIGNED_OUT : UNKNOWN);
      setTried(true);
      setBusy(false);
    }
  }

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
      confirmLabel={tried ? "Retry" : "Delete forever"}
      danger
      busy={busy}
      confirmDisabled={
        typed.normalize("NFKC").trim().toUpperCase() !== WORD || !online
      }
      onConfirm={() => void remove()}
      onCancel={onClose}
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
