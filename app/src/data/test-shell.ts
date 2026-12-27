// What the tests of the app shell share: a followed session against the
// stand-in server, torn down after each test. Used by tests only.

import { act, cleanup, fireEvent, screen } from "@testing-library/react";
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
  let stop: () => Promise<void>;
  const shell = {
    server: undefined as unknown as ReturnType<typeof fakeSupabase>,
    client: undefined as unknown as ReturnType<typeof createSupabase>,
    me: "",
    // As at the next start of the app.
    restart() {
      act(() => {
        void stop();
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
  afterEach(async () => {
    cleanup();
    // Waiting needs the real ones.
    vi.useRealTimers();
    // Nothing a test started is left to run without its page.
    await act(() => stop());
    history.replaceState(null, "", "/");
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  return shell;
}

// Presses the screen's Reload, and gives what stands for the page's reload.
export function pressReload() {
  const reload = vi.fn();
  const { href, origin, pathname, search, hash } = location;
  vi.stubGlobal("location", { href, origin, pathname, search, hash, reload });
  fireEvent.click(screen.getByRole("button", { name: "Reload" }));
  return reload;
}
