// Which sections the server has what it needs for (GET /health,
// docs/contracts/api.md). Asked at each start, which also wakes it (./wake), and
// the last answer kept on the device. Public, so signing out leaves it.

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Health } from "../lib/api-types";
import { hasSpeakingTest } from "../lib/levels";
import { apiUrl } from "./supabase";
import {
  hasAnswered,
  isSilent,
  isSlow,
  KEPT_SECTIONS,
  subscribe,
  wake,
  wakeIfStale,
} from "./wake";

export type Section = Health["open"][number];

// What a screen says while it waits for a server that sleeps.
export const WAKING = "Waking up the service. This can take a minute.";

// Whether the server is being woken and has not answered at once, for what has
// to wait for it. A screen that needs it asks as it opens (`needed`).
export function useWaking(needed = true) {
  useEffect(() => {
    const base = apiUrl();
    if (needed && base) wakeIfStale(base);
  }, [needed]);
  return useSyncExternalStore(subscribe, () => {
    const base = apiUrl();
    return !!base && isSlow(base);
  });
}

// What is known: the answer kept, or none open once there is none to wait for.
// Null while the first answer may still come.
function known() {
  const answer = localStorage.getItem(KEPT_SECTIONS);
  if (answer) return answer;
  const base = apiUrl();
  return !base || isSilent(base) ? "[]" : null;
}

// Whether the asking brought nothing and nothing is kept: whether a section is
// open cannot be said, and `askAgain` may find out.
export const useNoAnswer = () =>
  useSyncExternalStore(subscribe, () => {
    const base = apiUrl();
    return !localStorage.getItem(KEPT_SECTIONS) && !!base && isSilent(base);
  });

export function askAgain() {
  const base = apiUrl();
  if (base) void wake(base);
}

// Undefined until it is known which sections are open.
export function useKnownSections(): readonly Section[] | undefined {
  useEffect(() => {
    const base = apiUrl();
    // Asked once at each start (data/supabase), and here where that brought
    // nothing.
    if (base && !hasAnswered(base)) void wake(base);
  }, []);
  const text = useSyncExternalStore(subscribe, known);
  return useMemo(
    () => (text === null ? undefined : (JSON.parse(text) as Section[])),
    [text],
  );
}

// Whether HSK Speaking's screens are to be shown at `level`: the level has a
// speaking test and the server has it open, or may still say so and is being
// woken, which those screens tell. Undefined while that is not known.
export function useSpeakingOpen(level: number | null | undefined) {
  const sections = useKnownSections();
  const waking = useWaking(false);
  if (!level) return undefined;
  if (!hasSpeakingTest(level)) return false;
  return sections?.includes("speaking") ?? (waking || undefined);
}
