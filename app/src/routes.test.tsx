// Joining the features' routes (docs/contracts/app.md, Routes).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { onboarded, setUpShell } from "./data/test-shell";
import { SLOW_MS } from "./ui/Loading";

// A section whose screens never arrive.
vi.mock(
  "./features/vocabulary/routes",
  () => new Promise<never>(() => undefined),
);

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
  const reload = vi.fn();
  const { href, origin, pathname, search, hash } = location;
  vi.stubGlobal("location", { href, origin, pathname, search, hash, reload });
  fireEvent.click(screen.getByRole("button", { name: "Reload" }));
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
  ['["speaking"]', 3, "Coming later", "/test/speaking"],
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
  await shows("Coming later");
  expect(at()).toBe("/test/speaking");
});
