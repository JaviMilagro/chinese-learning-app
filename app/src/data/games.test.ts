// What the games keep is the learner's and this device's alone
// (docs/vocabulary.md 5.7).

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { signOut } from "./account";
import { useGames } from "./functions";
import { signInOnboarded, setUpShell, stored } from "./test-shell";

const shell = setUpShell("games");

const add = (letter: string) => (kept: unknown) => ({
  letters: `${(kept as { letters?: string } | undefined)?.letters ?? ""}${letter}`,
});

test("each change is given what the one before kept, and no server hears of it", async () => {
  await signInOnboarded(shell);
  const { result } = renderHook(() => useGames());
  await waitFor(() => {
    expect(result.current[0]).toBeNull();
  });
  const writes = () =>
    shell.server.calls.filter((call) => call.method !== "GET").length;
  const before = writes();
  await act(() =>
    Promise.all([result.current[1](add("a")), result.current[1](add("b"))]),
  );
  await waitFor(() => {
    expect(result.current[0]).toEqual({ letters: "ab" });
  });
  expect(writes()).toBe(before);
});

test("signing out takes it from the device", async () => {
  await signInOnboarded(shell);
  const { result, unmount } = renderHook(() => useGames());
  await act(() => result.current[1](add("a")));
  unmount();
  await act(() => signOut());
  expect(await stored()).not.toContain(`learner:${shell.me}`);
  await signInOnboarded(shell);
  const again = renderHook(() => useGames());
  await waitFor(() => {
    expect(again.result.current[0]).toBeNull();
  });
});
