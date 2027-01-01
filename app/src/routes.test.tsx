// Joining the features' routes (docs/contracts/app.md, Routes).

import { act, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { confirmKnown, useReviewItems } from "./data/functions";
import { onboarded, pressReload, setUpShell } from "./data/test-shell";
import { wordsOfLevel } from "./lib/words";
import { SLOW_MS } from "./ui/Loading";

// jsdom records nothing, and HSK Speaking says so before it starts.
beforeEach(() => {
  vi.stubGlobal("MediaRecorder", { isTypeSupported: () => true });
});

// A section whose screens never arrive.
vi.mock(
  "./features/vocabulary/routes",
  () => new Promise<never>(() => undefined),
);

// The store of a waiting screen of "Words I know", which a test can hold back.
const store = vi.hoisted(() => ({ held: Promise.resolve() }));
vi.mock("./data/functions", async (actual) => {
  const real = await actual<typeof import("./data/functions")>();
  return {
    ...real,
    storeKnown: () => store.held.then(real.storeKnown),
  };
});

const shell = setUpShell("routes");

test("a long wait for a section offers a way out", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", "/vocabulary");
  render(<App />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  act(() => {
    vi.advanceTimersByTime(SLOW_MS);
  });
  const reload = pressReload();
  expect(reload).toHaveBeenCalledOnce();
});

// /test/speaking typed by a learner at `level`.
async function typed(level: number) {
  shell.server.profiles.set(shell.me, { ...onboarded(), hsk_level: level });
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", "/test/speaking");
  render(<App />);
}
const shows = (text: string | RegExp) =>
  screen.findByText(text, {}, { timeout: 4000 });
const at = () => location.pathname + location.search;

test.each([
  ['["speaking"]', 3, /^Three parts:/, "/test/speaking"],
  ['["speaking"]', 2, /no speaking test at HSK 1 and 2/, "/test?tab=speaking"],
  ['["talk","marking"]', 3, "Coming later", "/test?tab=speaking"],
])(
  "with %s open at HSK %i, /test/speaking reads %s",
  async (open, level, text, address) => {
    localStorage.setItem("open-sections", open);
    await typed(level);
    const entries = history.length;
    await shows(text);
    await vi.waitFor(() => {
      expect(at()).toBe(address);
    });
    // Sent on in place: Back does not return to what sent the learner away.
    expect(history.length).toBe(entries);
  },
);

test("a first visit waits for the server before it decides", async () => {
  vi.stubEnv("VITE_API_URL", "https://api.routes.test");
  const real = fetch;
  let answer: (response: Response) => void = () => undefined;
  vi.stubGlobal("fetch", (...args: Parameters<typeof fetch>) =>
    new Request(...args).url.endsWith("/health")
      ? new Promise<Response>((done) => {
          answer = done;
        })
      : real(...args),
  );
  await typed(3);
  await shows("Loading…");
  expect(at()).toBe("/test/speaking");
  act(() => {
    answer(Response.json({ ok: true, open: ["speaking"] }));
  });
  await shows(/^Three parts:/);
  expect(at()).toBe("/test/speaking");
});

// docs/vocabulary.md 5.1: the app was closed on "Words I know".
test("a screen left unstored is stored as the app starts, on any route", async () => {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  const items = renderHook(() => useReviewItems("word"));
  await vi.waitFor(() => {
    expect(items.result.current).toBeDefined();
  });
  const words = await wordsOfLevel(2);
  await act(() => confirmKnown(2, words.slice(0, 10), new Set()));
  items.unmount();
  expect(shell.server.items(shell.me).size).toBe(0);
  let release: () => void = () => undefined;
  store.held = new Promise<void>((done) => {
    release = done;
  });
  history.replaceState(null, "", "/");
  render(<App />);
  // No screen shows while the store waits.
  await act(() => new Promise((done) => setTimeout(done, 100)));
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  expect(screen.queryByRole("heading")).toBeNull();
  release();
  expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(shell.server.items(shell.me).size).toBe(10);
  });
});
