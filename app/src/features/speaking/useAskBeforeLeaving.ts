// Asks once before a practice under way is left, also at the phone's Back. The
// app's router cannot hold a screen, so the practice stands on an extra entry of
// the history: the first Back leaves that one, and the screen is still here.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLeave } from "../../ui/useLeave";

type State = { idx?: number; speaking?: true } | null;
const state = () => window.history.state as State;
const onGuard = () => state()?.speaking === true;

export function useAskBeforeLeaving(underway: boolean, hub: string) {
  const [asking, setAsking] = useState(false);
  const out = useLeave(hub);
  // For the listener, which is put on once: the router's render could take a
  // new one off before the browser called it.
  const latest = useRef({ asking, out });
  useLayoutEffect(() => {
    latest.current = { asking, out };
  });
  // A step off the entry is on its way.
  const stepping = useRef(false);

  useEffect(() => {
    if (underway) {
      const here = window.location.pathname;
      const back = () => {
        // Forward, onto the entry, or a Back the router has taken elsewhere.
        if (onGuard() || window.location.pathname !== here) return;
        // Back with the question open leaves.
        if (latest.current.asking) latest.current.out();
        else setAsking(true);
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

  // Only while a tap or a key on a button is handled: Chromium's own Back skips
  // an entry added without one, and every other entry of the app with it.
  const enter = () => {
    if (onGuard()) return;
    if (!state()?.idx) {
      // Opened at this address: the hub goes beneath, so that Back stays in
      // the app.
      const here = window.location.href;
      window.history.replaceState(state(), "", hub);
      window.history.pushState({ ...state(), idx: 1 }, "", here);
    }
    window.history.pushState({ ...state(), speaking: true }, "");
  };

  return {
    asking,
    enter,
    ask: () => {
      setAsking(true);
    },
    // `tapped`: the question's own button, not Escape.
    stay: (tapped: boolean) => {
      setAsking(false);
      if (tapped) enter();
    },
    leave: () => {
      // Off the extra entry first; the listener then goes on.
      if (onGuard()) window.history.back();
      else out();
    },
  };
}
