import { render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";

const settings = ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"];
const set = (value: string) => {
  for (const name of settings) vi.stubEnv(name, value);
};
afterEach(() => {
  vi.unstubAllEnvs();
});

test("the app renders its title", () => {
  set("set");
  render(<App />);
  expect(
    screen.getByRole("heading", { name: "Chinese Learning App" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

// docs/contracts/app.md: a missing setting is said plainly.
test("missing settings are named", () => {
  set("");
  render(<App />);
  for (const name of settings)
    expect(screen.getByRole("alert")).toHaveTextContent(name);
});
