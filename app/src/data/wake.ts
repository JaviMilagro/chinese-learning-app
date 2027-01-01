// The server sleeps when nobody has asked it anything for 15 minutes, and takes
// about a minute to wake (docs/contracts/app.md, A server that sleeps). It is
// woken with GET /health, which costs nothing and is public, so that no call
// that costs has to be sent to find out.

import type { Health } from "../lib/api-types";

// Where the last answer's open sections are kept (./open).
export const KEPT_SECTIONS = "open-sections";
// A server heard from this long ago may be asleep.
const AWAKE_FOR_MS = 14 * 60_000;
// How long a server may take before the learner is told that it is waking.
export const SAY_AFTER_MS = 1_500;
// A server that wakes may hold one request this long, answer it with the
// host's own page, or drop it: another follows after the pause.
export const TRY_MS = 100_000;
export const PAUSE_MS = 3_000;
// Then the waiting is over, until something asks again.
export const GIVE_UP_MS = 180_000;

interface Server {
  base: string;
  // When it last answered, and whether it ever has since the app started.
  heardAt?: number | undefined;
  answered: boolean;
  asking?: Promise<boolean> | undefined;
  // It has not answered at once: what waits for it says so.
  slow: boolean;
  // The last asking brought nothing.
  silent: boolean;
  // Ends the pause between two tries.
  poke?: (() => void) | undefined;
}

let server: Server | undefined;
const listeners = new Set<() => void>();
const tell = () => {
  listeners.forEach((listener) => {
    listener();
  });
};

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const serverAt = (base: string) => {
  if (server?.base !== base)
    server = { base, answered: false, slow: false, silent: false };
  return server;
};

const fresh = (at: Server) =>
  at.heardAt !== undefined && Date.now() - at.heardAt < AWAKE_FOR_MS;

// The open sections, or null for anything that is not our server's answer.
async function health(base: string) {
  try {
    const response = await fetch(`${base}/health`, {
      signal: AbortSignal.timeout(TRY_MS),
      redirect: "error",
      cache: "no-store",
    });
    // A login portal's page, or the host's while it wakes, is no answer.
    const body = (await response.json()) as Partial<Health> | null;
    return response.ok && Array.isArray(body?.open) ? body.open : null;
  } catch {
    return null;
  }
}

const pause = (at: Server) =>
  new Promise<void>((done) => {
    const timer = setTimeout(done, PAUSE_MS);
    at.poke = () => {
      clearTimeout(timer);
      done();
    };
  });

async function ask(at: Server) {
  at.silent = false;
  tell();
  const since = Date.now();
  const late = setTimeout(() => {
    at.slow = true;
    tell();
  }, SAY_AFTER_MS);
  try {
    for (;;) {
      const open = await health(at.base);
      // Another server is asked for now.
      if (server !== at) return false;
      if (open) {
        at.heardAt = Date.now();
        at.answered = true;
        try {
          localStorage.setItem(KEPT_SECTIONS, JSON.stringify(open));
        } catch {
          // A full device keeps the list it had.
        }
        return true;
      }
      // With no connection there is nothing to wait for.
      if (!navigator.onLine || Date.now() - since >= GIVE_UP_MS) {
        at.silent = true;
        return false;
      }
      at.slow = true;
      tell();
      await pause(at);
    }
  } finally {
    clearTimeout(late);
    at.slow = false;
    at.asking = undefined;
    tell();
  }
}

// A connection that returns, or an app back in front after a while, asks again.
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  const again = () => {
    if (!server) return;
    if (server.asking) server.poke?.();
    else if (!fresh(server)) void wake(server.base);
  };
  window.addEventListener("online", again);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") again();
  });
}

// Asks the server until it answers, which it says, or the waiting is over.
// Whoever asks meanwhile shares the one asking.
export function wake(base: string): Promise<boolean> {
  listen();
  const at = serverAt(base);
  at.asking ??= ask(at);
  return at.asking;
}

// False only once the app has set out to wake the server and it may be asleep.
export const ready = () => !server || fresh(server);

// Resolves with true once the server can be asked, with false where it cannot
// be woken.
export const awake = () =>
  !server || fresh(server) ? Promise.resolve(true) : wake(server.base);

// Wakes the server unless it was just heard from.
export function wakeIfStale(base: string) {
  if (!fresh(serverAt(base))) void wake(base);
}

// What the calls to the server found: it answered, or it did not.
export function heard(answered: boolean) {
  if (!server) return;
  server.heardAt = answered ? Date.now() : undefined;
}

export const isSlow = (base: string) =>
  server?.base === base && server.slow && navigator.onLine;
export const isSilent = (base: string) =>
  server?.base === base && server.silent;
export const hasAnswered = (base: string) =>
  server?.base === base && server.answered;
