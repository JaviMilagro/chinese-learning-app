// Joining the features' routes (docs/contracts/app.md, Routes).

import { act, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { onboarded, pressReload, setUpShell } from "./data/test-shell";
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
  const reload = pressReload();
  expect(reload).toHaveBeenCalledOnce();
});
