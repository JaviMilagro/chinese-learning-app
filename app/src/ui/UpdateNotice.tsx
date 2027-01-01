// "A new version is ready" (docs/contracts/app.md, A new version). It stands
// above the screen, in the page, so it covers nothing.

import { useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { putUpdateAway, takeUpdate, useUpdate } from "../lib/update";
import { Button } from "./Button";
import { CloseButton } from "./CloseButton";
import { focusScreenHeading } from "./focus";
import styles from "./UpdateNotice.module.css";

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

export function UpdateNotice() {
  const update = useUpdate();
  const { pathname } = useLocation();
  const quiet = SHOWN_ON.has(pathname.replace(/(?<=.)\/+$/, ""));
  // Loaded again only here: a learner who has moved on is left alone until they
  // are back on a screen of the list (but for a screen that never came, lib/update).
  useEffect(() => {
    if (update === "taken" && quiet) location.reload();
  }, [update, quiet]);
  // The button goes with the slow notice: its words take the focus it had.
  const words = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (update === "slow" && document.activeElement === document.body)
      words.current?.focus();
  }, [update]);
  const shown = quiet && update !== "none" && update !== "put-away";
  // Always there, so that a screen reader hears what is put in it.
  return (
    <div aria-live="polite">
      {shown && (
        <div className={styles.notice}>
          <p ref={words} tabIndex={-1}>
            {update === "slow"
              ? "Close the app and open it again to finish updating."
              : "A new version is ready."}
          </p>
          {update !== "slow" && (
            <Button
              variant="tinted"
              unavailable={update !== "ready"}
              onClick={takeUpdate}
            >
              {update === "ready" ? "Update" : "Updating…"}
            </Button>
          )}
          {(update === "ready" || update === "slow") && (
            <CloseButton
              label="Dismiss update notice"
              onClick={() => {
                putUpdateAway();
                focusScreenHeading();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
