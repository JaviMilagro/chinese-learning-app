// Asks once before a practice under way is left, also at the phone's Back. The
// app's router cannot hold a screen, so the practice stands on an entry of the
// history of its own: Back leaves that one, and the screen is still here.

import { useEffect, useRef, useState } from "react";

const onGuard = () =>
  (window.history.state as { speaking?: boolean } | null)?.speaking === true;

const guard = () => {
  if (!onGuard())
    window.history.pushState(
      { ...(window.history.state as object), speaking: true },
      "",
    );
};

export function useAskBeforeLeaving(underway: boolean) {
  const [asking, setAsking] = useState(false);
  // While our own step back is on its way.
  const dropping = useRef(false);

  useEffect(() => {
    if (!underway) return;
    guard();
    const back = () => {
      if (!dropping.current) setAsking(true);
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
    };
  }, [underway]);

  // Takes the extra entry off the history, if it is still on top, then goes on.
  const drop = (then?: () => void) => {
    if (!onGuard()) {
      then?.();
      return;
    }
    dropping.current = true;
    window.addEventListener(
      "popstate",
      () => {
        dropping.current = false;
        then?.();
      },
      { once: true },
    );
    window.history.back();
  };

  return {
    asking,
    ask: () => {
      setAsking(true);
    },
    stay: () => {
      setAsking(false);
      // After Back the entry is gone; this tap may put it back.
      guard();
    },
    drop,
  };
}
