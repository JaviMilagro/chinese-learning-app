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

test.each([
  ['["speaking"]', "/test/speaking", ""],
  ['["talk","marking"]', "/test", "?tab=speaking"],
])(
  "with %s open, /test/speaking is at %s%s",
  async (open, pathname, search) => {
    localStorage.setItem("open-sections", open);
    shell.server.profiles.set(shell.me, onboarded());
    await signIn(shell.client, shell.me);
    history.replaceState(null, "", "/test/speaking");
    render(<App />);
    await screen.findByText(
      search ? /no speaking test at HSK 1 and 2/ : "Coming later",
      {},
      { timeout: 4000 },
    );
    expect([location.pathname, location.search]).toEqual([pathname, search]);
  },
);
