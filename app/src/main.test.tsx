import { act } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const followSession = vi.hoisted(() => vi.fn());
vi.mock("./data/learner", async (original) => ({
  ...(await original<object>()),
  followSession,
}));

const start = (settings: string) => {
  vi.stubEnv("VITE_SUPABASE_URL", settings && "https://supabase.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", settings);
  return act(() => import("./main"));
};

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  vi.resetModules();
  followSession.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

test("the app follows who is signed in", async () => {
  await start("sb_publishable_test");
  expect(followSession).toHaveBeenCalledOnce();
});

test("without settings there is no one to follow", async () => {
  await start("");
  expect(followSession).not.toHaveBeenCalled();
});
