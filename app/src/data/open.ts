// Which sections the server has what it needs for (GET /health,
// docs/contracts/api.md). Asked once at each start, with a connection, and the
// last answer kept on the device. Public, so signing out leaves it.

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Health } from "../lib/api-types";
import { hasSpeakingTest } from "../lib/levels";
import { TIMEOUT_MS } from "./account";
import { apiUrl } from "./supabase";

export type Section = Health["open"][number];

const KEY = "open-sections";
const listeners = new Set<() => void>();
// The server that has answered, or is being asked, since the app started.
let asked: string | undefined;
// The server whose last asking brought nothing.
let silent: string | undefined;

const tellAll = () => {
  listeners.forEach((tell) => {
    tell();
  });
};

async function ask() {
  const base = apiUrl();
  if (!base || asked === base) return;
  asked = base;
  try {
    const response = await fetch(`${base}/health`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "error",
    });
    // A login portal's page, or an error's, is no answer.
    const body = (await response.json()) as Partial<Health> | null;
    if (!response.ok || !Array.isArray(body?.open))
      throw new Error("no answer");
    localStorage.setItem(KEY, JSON.stringify(body.open));
    tellAll();
  } catch {
    // Asked again when the connection returns, or by the next screen.
    asked = undefined;
    silent = base;
    tellAll();
  }
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

// What is known: the answer kept, or none open once there is none to wait for.
// Null while the first answer may still come.
function known() {
  const answer = localStorage.getItem(KEY);
  if (answer) return answer;
  const base = apiUrl();
  return !base || silent === base ? "[]" : null;
}

// Whether the one asking brought nothing and nothing is kept: whether a section
// is open cannot be said, and `askAgain` may find out.
export const useNoAnswer = () =>
  useSyncExternalStore(subscribe, () => {
    const base = apiUrl();
    return !localStorage.getItem(KEY) && !!base && silent === base;
  });

export function askAgain() {
  silent = undefined;
  tellAll();
  void ask();
}

// Undefined until it is known which sections are open.
export function useKnownSections(): readonly Section[] | undefined {
  useEffect(() => {
    const online = () => {
      void ask();
    };
    online();
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("online", online);
    };
  }, []);
  const text = useSyncExternalStore(subscribe, known);
  return useMemo(
    () => (text === null ? undefined : (JSON.parse(text) as Section[])),
    [text],
  );
}

const NONE: readonly Section[] = [];

// None until the server has once said so.
export const useOpenSections = (): readonly Section[] =>
  useKnownSections() ?? NONE;

// Whether HSK Speaking can be used at `level`: the level has a speaking test and
// the server has it open. Undefined while that is not known.
export function useSpeakingOpen(level: number | null | undefined) {
  const sections = useKnownSections();
  if (!level) return undefined;
  if (!hasSpeakingTest(level)) return false;
  return sections?.includes("speaking");
}
