import { useEffect, useRef, useState } from "react";
import { countUnsaved, signOut } from "../../data/account";
import { useMessage } from "../../ui/focus";

const FAILED = "That did not work. Try again.";

// docs/contracts/app.md, Offline: signing out with unsent changes warns first.
export function SignOut() {
  const [unsaved, setUnsaved] = useState(0);
  const [stayed, setStayed] = useState(false);
  const [message, say] = useMessage();
  const button = useRef<HTMLButtonElement>(null);
  const stay = useRef<HTMLButtonElement>(null);
  // Back to the button that was pressed, or to the safe way on from a warning.
  useEffect(() => {
    if (unsaved > 0) stay.current?.focus();
    else if (stayed) button.current?.focus();
  }, [unsaved, stayed]);

  async function leave(sure: boolean) {
    say(null);
    try {
      const count = sure ? 0 : await countUnsaved();
      if (count === 0) await signOut();
      else setUnsaved(count);
    } catch {
      say(FAILED);
    }
  }

  return (
    <>
      {message}
      {unsaved === 0 ? (
        <button ref={button} type="button" onClick={() => void leave(false)}>
          Sign out
        </button>
      ) : (
        <div role="alertdialog" aria-labelledby="unsaved">
          <p id="unsaved">
            {unsaved === 1 ? "1 change has" : `${String(unsaved)} changes have`}{" "}
            not been saved to your account. Signing out deletes{" "}
            {unsaved === 1 ? "it" : "them"}.
          </p>
          <button type="button" onClick={() => void leave(true)}>
            Sign out and delete
          </button>
          <button
            ref={stay}
            type="button"
            onClick={() => {
              setUnsaved(0);
              setStayed(true);
            }}
          >
            Stay signed in
          </button>
        </div>
      )}
    </>
  );
}
