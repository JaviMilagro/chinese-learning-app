// docs/contracts/app.md, Routes and Guard.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { onboarded, setUpShell } from "./data/test-shell";

const shell = setUpShell("guard");
const heading = (name: string) => screen.findByRole("heading", { name });

test("a signed-out visitor is sent to sign in", async () => {
  history.replaceState(null, "", "/onboarding");
  render(<App />);
  await heading("Learn Chinese");
  expect(location.pathname).toBe("/sign-in");
});

test("a learner without a profile is onboarded first", async () => {
  await signIn(shell.client, shell.me);
  render(<App />);
  await heading("What should we call you?");
  expect(location.pathname).toBe("/onboarding");
});

test("finishing onboarding leads home", async () => {
  await signIn(shell.client, shell.me);
  render(<App />);
  await heading("What should we call you?");
  fireEvent.change(screen.getByLabelText("Display name"), {
    target: { value: "Ana" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await heading("Where are you starting?");
  fireEvent.click(
    screen.getByRole("button", { name: "Start learning at HSK 1" }),
  );
  await screen.findByRole("link", { name: "Profile" });
  expect(location.pathname).toBe("/");
});

test("an onboarded learner is not asked again", async () => {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", "/onboarding");
  render(<App />);
  await vi.waitFor(() => {
    expect(location.pathname).toBe("/");
  });
});

// docs/account.md, edge cases: a returning user.
test("signing in on the sign-in screen leads home", async () => {
  shell.server.profiles.set(shell.me, onboarded());
  render(<App />);
  await heading("Learn Chinese");
  await act(() => signIn(shell.client, shell.me));
  await screen.findByRole("link", { name: "Profile" });
  expect(location.pathname).toBe("/");
});
