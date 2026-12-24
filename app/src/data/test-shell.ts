// What the tests of the app shell share: a followed session against the
// stand-in server, torn down after each test. Used by tests only.

import { act, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { fakeSupabase } from "./fake-supabase";
import { followSession } from "./learner";
import { createSupabase } from "./supabase";

export const onboarded = () => ({
  display_name: "Ana",
  hsk_level: 2,
  highest_unlocked_level: 3,
  onboarded: true,
});

export const stored = async () =>
  (await indexedDB.databases()).map((database) => database.name);

export function setUpShell(name: string) {
  let run = 0;
  let stop: () => void;
  const shell = {
    server: undefined as unknown as ReturnType<typeof fakeSupabase>,
    client: undefined as unknown as ReturnType<typeof createSupabase>,
    me: "",
    // As at the next start of the app.
    restart() {
      act(() => {
        stop();
      });
      shell.client = createSupabase();
      stop = followSession(shell.client);
    },
  };
  beforeEach(() => {
    shell.server = fakeSupabase();
    shell.me = `${name}-${String(++run)}`;
    shell.client = createSupabase();
    stop = followSession(shell.client);
  });
  afterEach(() => {
    cleanup();
    act(() => {
      stop();
    });
    history.replaceState(null, "", "/");
    localStorage.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  return shell;
}
