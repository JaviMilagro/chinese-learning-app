import { act } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { colors } from "./lib/theme";

const followSession = vi.hoisted(() => vi.fn());
vi.mock("./data/learner", async (original) => ({
  ...(await original<object>()),
  followSession,
}));
const createRoot = vi.hoisted(() => vi.fn());
vi.mock("react-dom/client", async (original) => {
  const client = await original<typeof import("react-dom/client")>();
  createRoot.mockImplementation(client.createRoot);
  return { ...client, createRoot };
});
const base = vi.hoisted(() => ({ loaded: false }));
vi.mock("./ui/base", () => {
  base.loaded = true;
  return {};
});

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

// docs/code-standards.md §1, theme: written on the root element at start-up.
test("the app starts with the theme and the global styles", async () => {
  await start("");
  expect(document.documentElement.style.getPropertyValue("--text")).toBe(
    colors.text,
  );
  expect(base.loaded).toBe(true);
  expect(document.body.textContent).toContain("VITE_SUPABASE_URL");
});

// React's own report would hold the whole error.
test("a crash is logged by logCrash", async () => {
  await start("");
  const { logCrash } = await import("./ui/logCrash");
  expect(createRoot.mock.lastCall?.[1]).toEqual({
    onCaughtError: logCrash,
    onRecoverableError: logCrash,
  });
});
