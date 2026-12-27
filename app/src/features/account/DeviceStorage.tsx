// What the app says when the device will not keep what the learner does
// (docs/contracts/app.md, Offline).

import { useId } from "react";
import { dismissUnsaved, signOut, useUnsaved } from "../../data/account";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import dialog from "../../ui/Dialog.module.css";
import screen from "../../ui/ErrorScreen.module.css";
import { useScreenHeading } from "../../ui/focus";

// Over whatever screen the change was made on, so that it does not go on as if
// the change were kept.
export function NotSaved() {
  const heading = useId();
  if (!useUnsaved()) return null;
  return (
    <Dialog
      labelledBy={heading}
      look="card"
      onClose={dismissUnsaved}
      // A stray tap must not put it away unread.
      dismissible={false}
      head={
        <h2 id={heading} className={dialog.title}>
          Your last change could not be saved.
        </h2>
      }
      foot={
        <div className={dialog.answers}>
          <Button onClick={dismissUnsaved}>OK</Button>
        </div>
      }
    >
      <p>This device cannot store it, and it could not be sent.</p>
    </Dialog>
  );
}

// In place of every screen, which would wait for what cannot be opened.
export function NoStorage() {
  const heading = useScreenHeading("Storage is blocked");
  return (
    <div className={screen.screen}>
      <h1 ref={heading} tabIndex={-1}>
        Storage is blocked.
      </h1>
      <p>
        This browser is not letting the app keep data on this device. Allow
        storage for this site, or use another browser.
      </p>
      <Button
        onClick={() => {
          location.reload();
        }}
      >
        Reload
      </Button>
      <Button variant="neutral" onClick={() => void signOut()}>
        Sign out
      </Button>
    </div>
  );
}
