// Which sections the server has what it needs for (GET /health,
// docs/contracts/api.md). Asked once at each start, with a connection, and the
// last answer kept on the device. Public, so signing out leaves it.

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Health } from "../lib/api-types";
import { TIMEOUT_MS } from "./account";
import { apiUrl } from "./supabase";

export type Section = Health["open"][number];

const KEY = "open-sections";
const listeners = new Set<() => void>();
// The server that has answered, or is being asked, since the app started.
let asked: string | undefined;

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
    listeners.forEach((tell) => {
      tell();
    });
  } catch {
    // Asked again when the connection returns, or by the next screen.
    asked = undefined;
  }
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

const kept = () => localStorage.getItem(KEY) ?? "[]";

// None until the server has once said so.
export function useOpenSections(): readonly Section[] {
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
  const text = useSyncExternalStore(subscribe, kept);
  return useMemo(() => JSON.parse(text) as Section[], [text]);
}
