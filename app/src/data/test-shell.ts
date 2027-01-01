// What the tests of the app shell share: a followed session against the
// stand-in server, torn down after each test. Used by tests only.

import {
  act,
  cleanup,
  fireEvent,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { fakeSupabase, signIn } from "./fake-supabase";
import { wordsOfLevel } from "../lib/words";
import { confirmKnown, useMockResult, useReviewItems } from "./functions";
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

// Until the app shows a submitted mock as stored. That the server has it, or
// that the queue is empty, is not the end: the app reads its own lists again
// only after that, and a screen shows the mock as still to be sent until then.
export async function shownStored(id: string) {
  const shown = renderHook(() => useMockResult(id));
  await waitFor(() => {
    expect(shown.result.current).toMatchObject({ status: "marking" });
  });
  shown.unmount();
}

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

// Signs in as a learner who is past onboarding, with the app's own server told of.
export async function signInOnboarded(shell: ReturnType<typeof setUpShell>) {
  vi.stubEnv("VITE_API_URL", "https://api.test");
  shell.server.profiles.set(shell.me, onboarded());
  await act(() => signIn(shell.client, shell.me));
}

// A learner whose first ten words were taken as known, not yet stored.
export async function confirmUnstored(shell: ReturnType<typeof setUpShell>) {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  const items = renderHook(() => useReviewItems("word"));
  await vi.waitFor(() => {
    expect(items.result.current).toBeDefined();
  });
  const words = await wordsOfLevel(2);
  await act(() => confirmKnown(2, words.slice(0, 10), new Set()));
  items.unmount();
}

// Presses the screen's Reload, and gives what stands for the page's reload.
export function pressReload() {
  const reload = vi.fn();
  const { href, origin, pathname, search, hash } = location;
  vi.stubGlobal("location", { href, origin, pathname, search, hash, reload });
  fireEvent.click(screen.getByRole("button", { name: "Reload" }));
  return reload;
}
