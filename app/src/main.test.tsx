import { act } from "react";
import { expect, test, vi } from "vitest";
import { colors } from "./lib/theme";

// docs/code-standards.md §1, theme: written on the root element at start-up.
test("the app starts with the theme written", async () => {
  // Without settings there is no session to follow.
  vi.stubEnv("VITE_SUPABASE_URL", "");
  const root = document.body.appendChild(document.createElement("div"));
  root.id = "root";
  await act(() => import("./main"));
  expect(document.documentElement.style.getPropertyValue("--text")).toBe(
    colors.text,
  );
  expect(root.textContent).toContain("VITE_SUPABASE_URL");
  vi.unstubAllEnvs();
});
