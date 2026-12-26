// Removing the account (docs/account.md §3.4 and §8). The request is kept here
// and not in the dialog, which Back takes away: what became of it is told
// wherever the learner then is.

import { useSyncExternalStore } from "react";
import { api, ApiError } from "../../data/api";
import { signOut } from "../../data/account";
import {
  currentUserId,
  noteDeletionAsked,
  sayFarewell,
  subscribeView,
  wipeLearner,
} from "../../data/learner";
import { storedUserId } from "../../data/supabase";

// An answer can be lost after the account is gone: it is never said that
// deleting failed.
export const FAILED = {
  unconfirmed: "We could not confirm that your account was deleted. Try again.",
  ended:
    "Your sign-in has ended, so we cannot tell whether your account was deleted. Sign out and sign in again to check.",
};

interface Attempt {
  of: string;
  // Null while the request is on its way.
  failed: keyof typeof FAILED | null;
  again: boolean;
}

let attempt: Attempt | null = null;
// Whether the dialog is on screen to tell of it.
let watched = false;
const listeners = new Set<() => void>();
const tell = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
function become(next: Attempt | null) {
  attempt = next;
  tell();
}

// It is forgotten once its learner is no longer the one signed in: what was not
// told them then is not told at their next sign-in.
subscribeView(() => {
  if (attempt && attempt.of !== currentUserId()) become(null);
});

export const useDeletion = () => useSyncExternalStore(subscribe, () => attempt);
export const useWatched = () => useSyncExternalStore(subscribe, () => watched);

export function watchDeletion() {
  watched = true;
  tell();
  return () => {
    watched = false;
    tell();
  };
}

// What was said of a failed attempt has been read.
export function dismissDeletion() {
  if (attempt?.failed) become(null);
}

export async function deleteAccount(): Promise<void> {
  const of = currentUserId();
  if (of === null) return;
  const again = attempt?.of === of;
  const mine: Attempt = { of, failed: null, again };
  become(mine);
  noteDeletionAsked(of);
  try {
    await api.deleteAccount();
  } catch (error) {
    const ended = error instanceof ApiError && error.code === "not_signed_in";
    // Not one forgotten meanwhile.
    if (attempt === mine)
      become({ of, failed: ended ? "ended" : "unconfirmed", again });
    return;
  }
  // Another may have signed in meanwhile: they stay, and are told nothing. What
  // the device keeps says so first, before this tab has heard of it.
  const now = storedUserId();
  if (now === null || now === of) sayFarewell("deleted");
  // Removes what the device kept of the account asked about, and nothing else.
  if (now === of) await signOut();
  else await wipeLearner(of);
  if (attempt === mine) become(null);
}
