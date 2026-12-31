// "A new version is ready" (docs/contracts/app.md, A new version). It stands
// above the screen, in the page, so it covers nothing.

import { useLocation } from "react-router";
import { putUpdateAway, takeUpdate, useUpdate } from "../lib/update";
import { Button } from "./Button";
import { CloseButton } from "./CloseButton";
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
  const shown =
    (update === "ready" || update === "loading") &&
    SHOWN_ON.has(pathname.replace(/(?<=.)\/+$/, ""));
  // Always there, so that a screen reader hears what is put in it.
  return (
    <div aria-live="polite">
      {shown && (
        <div className={styles.notice}>
          <p>A new version is ready.</p>
          <Button
            variant="tinted"
            disabled={update === "loading"}
            onClick={takeUpdate}
          >
            {update === "loading" ? "Updating…" : "Update"}
          </Button>
          {update === "ready" && (
            <CloseButton
              label="Dismiss update notice"
              onClick={putUpdateAway}
            />
          )}
        </div>
      )}
    </div>
  );
}
