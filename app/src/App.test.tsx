import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { fakeSupabase, signIn } from "./data/fake-supabase";
import { followSession } from "./data/learner";
import { createSupabase } from "./data/supabase";
import { useAudio } from "./lib/audio";

const settings = ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"];
const set = (value: string) => {
  for (const name of settings) vi.stubEnv(name, value);
};
afterEach(() => {
  vi.unstubAllEnvs();
});

test("with no one signed in the app asks them to", () => {
  set("https://supabase.test");
  render(<App />);
  expect(
    screen.getByRole("heading", { name: "Learn Chinese" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

// docs/contracts/app.md: a new tree for each user.
test("another user gets a new tree", async () => {
  fakeSupabase();
  const client = createSupabase();
  const stop = followSession(client);
  render(<App />);
  const tree = () => screen.getByRole("main");
  await act(() => signIn(client, "one"));
  const first = tree();
  await act(() => signIn(client, "one"));
  expect(tree()).toBe(first);
  await act(() => signIn(client, "two"));
  expect(tree()).not.toBe(first);
  act(() => {
    stop();
  });
  localStorage.clear();
  vi.unstubAllGlobals();
});

// docs/contracts/app.md, Recorded audio: the app says it, not the section.
test("a clip that cannot be played offline is said by the app", async () => {
  set("https://supabase.test");
  render(<App />);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(
    new DOMException("no source", "NotSupportedError"),
  );
  const { result } = renderHook(useAudio);
  await act(() => result.current.play("/audio/r11/a.mp4"));
  expect(screen.getByText("Audio unavailable offline")).toBeInTheDocument();
  vi.restoreAllMocks();
});

test("missing settings are named", () => {
  set("");
  render(<App />);
  for (const name of settings)
    expect(screen.getByRole("alert")).toHaveTextContent(name);
});
