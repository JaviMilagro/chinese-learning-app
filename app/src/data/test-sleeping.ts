// A server that sleeps, for the screens that wait for one. Used by tests only.

import { onTestFinished, vi } from "vitest";
import { wake } from "./wake";

let run = 0;

// The app's server is from here on one that does not answer GET /health until
// the function returned is called. Every other request goes where it went.
export function sleepingServer() {
  const base = `https://asleep-${String(++run)}.test`;
  vi.stubEnv("VITE_API_URL", base);
  let answer: () => void = () => undefined;
  const woken = new Promise<Response>((done) => {
    answer = () => {
      done(Response.json({ ok: true, open: ["talk", "speaking", "marking"] }));
    };
  });
  const others = fetch;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) =>
    new Request(input, init).url.startsWith(base) ? woken : others(input, init),
  );
  void wake(base);
  // Or what comes after would wait for it too.
  onTestFinished(() => {
    answer();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  return () => {
    answer();
  };
}
