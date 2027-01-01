// A new version of the app: noticing that one waits, and taking it when the
// learner asks (docs/contracts/app.md, A new version). Nothing here happens
// without that tap.

import { useEffect, useSyncExternalStore } from "react";
import {
  GIVE_UP_MESSAGE,
  STARTED_MESSAGE,
  TAKE_OVER_WITHIN_MS,
  UPDATE_MESSAGE,
} from "./config";

// How long after one look for a new version the app may look again.
export const CHECK_EVERY_MS = 3_600_000;

// "loading": tapped, and waiting for the new version to take over. "taken": it
// has, and the page is to be loaded again. "slow": it has not come in time.
export type Update =
  "none" | "ready" | "loading" | "taken" | "slow" | "put-away";

let update: Update = "none";
let asked = false;
let waitingFor: ServiceWorkerRegistration | undefined;
const listeners = new Set<() => void>();

// As the new version takes over, the browser can fail a request on its way to
// the old worker, and the screen that asked never shows. It has nothing to lose,
// so it is loaded again once the new one is in charge, also where the notice
// would not. Only for a file missed after the tap and around the take over, and
// only while what stands for that screen is up, at the same address.
let missed: { at: number; address: string } | undefined;
let takenAt: number | undefined;
let neverShown = 0;
const loadWhatWasMissed = () => {
  if (!missed || takenAt === undefined || neverShown === 0) return;
  if (Math.abs(takenAt - missed.at) > TAKE_OVER_WITHIN_MS) return;
  if (missed.address === location.pathname) location.reload();
};
addEventListener("vite:preloadError", () => {
  if (asked) missed = { at: Date.now(), address: location.pathname };
});

// For what stands in place of a screen that could not be shown, and only that:
// a screen already showing is never loaded again for a file it asks for.
export function useNeverShown(never = true) {
  useEffect(() => {
    if (!never) return undefined;
    neverShown += 1;
    loadWhatWasMissed();
    return () => {
      neverShown -= 1;
    };
  }, [never]);
}

// For each change of address, whatever the screen shows: once left, a miss is
// forgotten, since coming back is not the take over's doing.
export function forgetLeftMiss() {
  if (missed?.address !== location.pathname) missed = undefined;
}

function set(next: Update) {
  update = next;
  if (next === "taken") {
    takenAt = Date.now();
    loadWhatWasMissed();
  }
  for (const tell of listeners) tell();
}

// Put away, it stays away until the app is started again.
const ready = () => {
  if (update === "none") set("ready");
};

export function watchForUpdate(
  container: ServiceWorkerContainer,
  registration: ServiceWorkerRegistration,
) {
  waitingFor = registration;
  // The very first worker takes a page that had none: that is no new version.
  let held = container.controller !== null;
  // The worker may now delete what no open page needs.
  container.controller?.postMessage(STARTED_MESSAGE);
  // Waiting behind a running one, so the whole of it is stored.
  const look = () => {
    if (registration.waiting && registration.active) ready();
  };
  const follow = () => {
    registration.installing?.addEventListener("statechange", look);
  };
  registration.addEventListener("updatefound", follow);
  follow();
  look();
  container.addEventListener("controllerchange", () => {
    // Asked for here, however late: the page is loaded again. Another tab's tap
    // leaves this one running until it is asked.
    if (asked) set("taken");
    else if (held) ready();
    held = true;
  });

  // Never on a timer: at the start, and on coming back after a while.
  let looked = -Infinity;
  const check = () => {
    if (document.visibilityState !== "visible") return;
    if (Date.now() - looked < CHECK_EVERY_MS) return;
    looked = Date.now();
    // With no connection there is nothing to find.
    registration.update().catch(() => undefined);
  };
  document.addEventListener("visibilitychange", check);
  check();
}

export function takeUpdate() {
  if (update !== "ready") return;
  asked = true;
  const waiting = waitingFor?.waiting;
  // Another tab's tap has put it in charge already.
  if (!waiting) {
    set("taken");
    return;
  }
  set("loading");
  waitingFor?.active?.postMessage(GIVE_UP_MESSAGE);
  waiting.postMessage(UPDATE_MESSAGE);
  setTimeout(() => {
    if (update === "loading") set("slow");
  }, TAKE_OVER_WITHIN_MS);
}

export function putUpdateAway() {
  set("put-away");
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
};

export const useUpdate = () => useSyncExternalStore(subscribe, () => update);
