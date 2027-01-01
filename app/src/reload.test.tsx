// A reload on "Words I know" (docs/vocabulary.md 5.1), in the whole app. Not in
// a browser test: those run the development build, where React mounts every
// screen twice, and leaving the first mount stores the waiting screen.

import { act, render, renderHook, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { confirmKnown, useReviewItems } from "./data/functions";
import { onboarded, setUpShell } from "./data/test-shell";
import { wordsOfLevel } from "./lib/words";

const shell = setUpShell("reload");

test("the waiting screen stays unstored, with its Undo", async () => {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  const items = renderHook(() => useReviewItems("word"));
  await vi.waitFor(() => {
    expect(items.result.current).toBeDefined();
  });
  const words = await wordsOfLevel(2);
  await act(() => confirmKnown(2, words.slice(0, 10), new Set()));
  items.unmount();
  history.replaceState(null, "", "/vocabulary/known");
  render(<App />);
  const undo = await screen.findByRole(
    "button",
    { name: "Undo last 10" },
    { timeout: 10_000 },
  );
  // Time in which a store at the start would have been sent.
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(shell.server.items(shell.me).size).toBe(0);
  expect(undo).toBeInTheDocument();
}, 20_000);
