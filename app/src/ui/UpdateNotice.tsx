// "A new version is ready" (docs/contracts/app.md, A new version): a dialog in
// the middle of the screen.

import { useEffect, useId, useState } from "react";
import { useLocation } from "react-router";
import {
  forgetLeftMiss,
  putUpdateAway,
  takeUpdate,
  useUpdate,
} from "../lib/update";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import styles from "./Dialog.module.css";
import { SETTLE_MS, useSettled } from "./press";

// Where loading the page again loses nothing: Home, the first screen of each
// section, and Profile. A new screen is left out until it is added here.
const SHOWN_ON = new Set([
  "/",
  "/vocabulary",
  "/writing",
  "/listening",
  "/test",
  "/talk",
  "/profile",
]);

// What takes text, and so has the learner typing while it has the focus.
const TYPED_IN =
  "textarea, input:not([type=button], [type=checkbox], [type=radio], [type=range], [type=submit])";
// In another dialog or sheet, or typing.
const occupied = () =>
  document.querySelector("dialog[open]") !== null ||
  document.activeElement?.matches(TYPED_IN) === true;

// Whether the learner has been free for it since this was first asked: once
// true it stays, so that the dialog's own opening does not count against it.
function useFreed() {
  const [freed, setFreed] = useState(false);
  useEffect(() => {
    if (freed) return undefined;
    let later: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      later = undefined;
      if (!occupied()) setFreed(true);
    };
    const soon = (after: number) => {
      clearTimeout(later);
      later = setTimeout(look, after);
    };
    // Not at once on leaving a field: the tap that left it is still on its way.
    const left = () => {
      soon(SETTLE_MS);
    };
    // A dialog opens and closes with no change of focus to tell of it.
    const dialogs = new MutationObserver(() => {
      if (later === undefined) look();
    });
    dialogs.observe(document.body, {
      subtree: true,
      childList: true,
      attributeFilter: ["open"],
    });
    document.addEventListener("focusout", left);
    soon(0);
    return () => {
      clearTimeout(later);
      dialogs.disconnect();
      document.removeEventListener("focusout", left);
    };
  }, [freed]);
  return freed;
}

function Offer() {
  return useFreed() ? <UpdateDialog /> : null;
}

function UpdateDialog() {
  const update = useUpdate();
  const heading = useId();
  // No press that began before it could be read answers it.
  const settled = useSettled();
  const busy = update === "loading" || update === "taken";
  const answer = (act: () => void) => (clicks: number) => {
    if (settled.counts(clicks)) act();
  };
  return (
    <Dialog
      labelledBy={heading}
      look="card"
      middle
      busy={busy}
      onClose={putUpdateAway}
      head={
        // The focus starts here, so that no answer looks chosen already.
        <h2 id={heading} className={styles.title} tabIndex={-1} data-first>
          A new version is ready.
        </h2>
      }
      foot={
        <>
          {update === "ready" && (
            <div className={styles.answers}>
              <Button
                variant="neutral"
                onPress={settled.press}
                onClick={answer(putUpdateAway)}
              >
                Later
              </Button>
              <Button onPress={settled.press} onClick={answer(takeUpdate)}>
                Update
              </Button>
            </div>
          )}
          {update === "slow" && (
            <div className={styles.answers}>
              <Button onPress={settled.press} onClick={answer(putUpdateAway)}>
                OK
              </Button>
            </div>
          )}
        </>
      }
    >
      {/* Always there, so that what is put in it is heard. */}
      <p role="status" tabIndex={-1} className={styles.working} data-working>
        {busy && "Updating…"}
        {update === "slow" &&
          "Close the app and open it again to finish updating."}
      </p>
    </Dialog>
  );
}

export function UpdateNotice() {
  const update = useUpdate();
  const { pathname } = useLocation();
  const quiet = SHOWN_ON.has(pathname.replace(/(?<=.)\/+$/, ""));
  useEffect(() => {
    forgetLeftMiss();
  }, [pathname]);
  // Loaded again only here: a learner who has moved on is left alone until they
  // are back on a screen of the list (but for a screen that never came,
  // lib/update).
  useEffect(() => {
    if (update === "taken" && quiet) location.reload();
  }, [update, quiet]);
  const shown = quiet && update !== "none" && update !== "put-away";
  return shown ? <Offer /> : null;
}
