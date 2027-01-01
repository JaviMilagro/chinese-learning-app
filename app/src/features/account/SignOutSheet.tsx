// design/Profile: signing out is asked in a sheet. docs/contracts/app.md,
// Offline: signing out with unsent changes warns first.

import { useEffect, useRef, useState } from "react";
import { countUnsaved, signOut } from "../../data/account";
import { storeKnown } from "../../data/functions";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/focus";
import { useSettled } from "../../ui/press";
import { Sheet } from "../../ui/Sheet";
import styles from "./profile.module.css";

// It comes where "Sign out" was, so a second tap on that must not answer it.
function Delete({ onConfirm }: { onConfirm: () => void }) {
  const settled = useSettled();
  return (
    <Button
      variant="danger"
      onPress={settled.press}
      onClick={(clicks) => {
        if (settled.counts(clicks)) onConfirm();
      }}
    >
      Sign out and delete
    </Button>
  );
}

export function SignOutSheet({ onClose }: { onClose: () => void }) {
  const [unsaved, setUnsaved] = useState(0);
  const [message, say] = useMessage();
  const stay = useRef<HTMLButtonElement>(null);
  const warned = unsaved > 0;
  // To the safe way on from a warning.
  useEffect(() => {
    if (warned) stay.current?.focus();
  }, [warned]);

  async function leave(sure: boolean) {
    say(null);
    try {
      // What "Words I know" still holds is stored, or counted as unsaved.
      if (!sure) await storeKnown();
      const count = sure ? 0 : await countUnsaved();
      if (count === 0) await signOut();
      else setUnsaved(count);
    } catch {
      say("That did not work. Try again.");
    }
  }

  return (
    <Sheet title="Sign out on this device?" onClose={onClose}>
      <div
        className={styles.signOut}
        {...(warned && { role: "alertdialog", "aria-labelledby": "unsaved" })}
      >
        {warned ? (
          <p id="unsaved">
            {unsaved === 1 ? "1 change has" : `${String(unsaved)} changes have`}{" "}
            not been saved to your account. Signing out deletes{" "}
            {unsaved === 1 ? "it" : "them"}.
          </p>
        ) : (
          <p className={styles.muted}>
            Your level, saved words and review progress stay safely in your
            account for when you sign back in.
          </p>
        )}
        {message}
        <div className={styles.pair}>
          <Button ref={stay} variant="neutral" onClick={onClose}>
            Stay signed in
          </Button>
          {warned ? (
            <Delete onConfirm={() => void leave(true)} />
          ) : (
            <Button key="out" onClick={() => void leave(false)}>
              Sign out
            </Button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
