// A new version of the app: noticing that one waits, and taking it when the
// learner asks (docs/contracts/app.md, A new version). Nothing here happens
// without that tap.

import { useSyncExternalStore } from "react";
import { UPDATE_MESSAGE } from "./config";

// How long after one look for a new version the app may look again.
export const CHECK_EVERY_MS = 3_600_000;
// How long the new version has to take over before the page is loaded anyway.
export const TAKE_OVER_WITHIN_MS = 8_000;

export type Update = "none" | "ready" | "loading" | "put-away";

let update: Update = "none";
let waitingFor: ServiceWorkerRegistration | undefined;
const listeners = new Set<() => void>();

function set(next: Update) {
  update = next;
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
    // The tap's own, or another tab's: this one goes on until asked.
    if (update === "loading") location.reload();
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
  set("loading");
  const waiting = waitingFor?.waiting;
  // Another tab's tap has put it in charge already.
  if (!waiting) {
    location.reload();
    return;
  }
  waiting.postMessage(UPDATE_MESSAGE);
  setTimeout(() => {
    location.reload();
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
