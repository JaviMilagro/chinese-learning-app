// Asks once before a practice under way is left, also at the phone's Back. The
// app's router cannot hold a screen, so the practice stands on an entry of the
// history of its own: Back leaves that one, and the screen is still here.

import { useEffect, useRef, useState } from "react";

const onGuard = () =>
  (window.history.state as { speaking?: boolean } | null)?.speaking === true;

const guard = () => {
  window.history.pushState(
    { ...(window.history.state as object), speaking: true },
    "",
  );
};

export function useAskBeforeLeaving(underway: boolean) {
  const [asking, setAsking] = useState(false);
  // The learner has answered that they leave.
  const gone = useRef(false);
  // A step off the entry is on its way.
  const stepping = useRef(false);

  useEffect(() => {
    if (underway) {
      stepping.current = false;
      guard();
      // As with any dialog, Back closes the question if it is open.
      const back = () => {
        if (gone.current) return;
        guard();
        setAsking((open) => !open);
      };
      window.addEventListener("popstate", back);
      return () => {
        window.removeEventListener("popstate", back);
      };
    }
    // With nothing under way the entry only swallows a Back: it is left behind
    // by a practice that ended, a reload or Forward.
    const off = () => {
      if (!onGuard()) stepping.current = false;
      else if (!stepping.current) {
        stepping.current = true;
        window.history.back();
      }
    };
    off();
    window.addEventListener("popstate", off);
    return () => {
      window.removeEventListener("popstate", off);
    };
  }, [underway]);

  return {
    asking,
    ask: () => {
      setAsking(true);
    },
    stay: () => {
      setAsking(false);
    },
    // Off the extra entry, then on.
    leave: (then: () => void) => {
      gone.current = true;
      window.addEventListener("popstate", then, { once: true });
      window.history.back();
    },
  };
}
