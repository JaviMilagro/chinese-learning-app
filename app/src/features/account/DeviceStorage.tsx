// What the app says when the device will not keep what the learner does
// (docs/contracts/app.md, Offline).

import { useId, useState } from "react";
import { dismissUnsaved, signOut, useUnsaved } from "../../data/account";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import dialog from "../../ui/Dialog.module.css";
import screen from "../../ui/ErrorScreen.module.css";
import { useScreenHeading } from "../../ui/focus";
import line from "./deviceStorage.module.css";

// What is kept on the device alone: it is said above the screen, which goes on.
const HERE = {
  mock: "This device cannot save your mock. If you leave, reload or close the app, it is lost.",
  setting: "This device cannot keep that setting.",
};

// A change that is lost is said over whatever screen it was made on, so that it
// does not go on as if the change were kept.
export function NotSaved() {
  const heading = useId();
  const unsaved = useUnsaved();
  if (!unsaved) return null;
  if (unsaved !== "change")
    return (
      <div role="alert" className={line.line}>
        <p>{HERE[unsaved]}</p>
        <Button variant="neutral" onClick={dismissUnsaved}>
          OK
        </Button>
      </div>
    );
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

const BLOCKED = {
  blocked: {
    title: "Storage is blocked",
    advice:
      "This browser is not letting the app keep data on this device. Allow storage for this site, or use another browser.",
  },
  full: {
    title: "This device is full",
    advice:
      "There is no room to keep your progress. Free some space on this device, then reload.",
  },
};

// In place of every screen, which would wait for what cannot be opened.
export function NoStorage({ why }: { why: keyof typeof BLOCKED }) {
  const { title, advice } = BLOCKED[why];
  // Signing out removes what still waits to be sent, which cannot be read here.
  const [asked, setAsked] = useState(false);
  const heading = useScreenHeading(asked ? "Sign out?" : title);
  return (
    <div className={screen.screen}>
      <h1 ref={heading} tabIndex={-1}>
        {asked ? "Sign out?" : `${title}.`}
      </h1>
      {asked ? (
        <>
          <p role="alert">
            Changes not sent yet will be deleted from this device.
          </p>
          <Button onClick={() => void signOut()}>Sign out and delete</Button>
          <Button
            variant="neutral"
            onClick={() => {
              setAsked(false);
            }}
          >
            Cancel
          </Button>
        </>
      ) : (
        <>
          <p>{advice}</p>
          <Button
            onClick={() => {
              location.reload();
            }}
          >
            Reload
          </Button>
          <Button
            variant="neutral"
            onClick={() => {
              setAsked(true);
            }}
          >
            Sign out
          </Button>
        </>
      )}
    </div>
  );
}
