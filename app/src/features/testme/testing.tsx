// What the tests of the Test Me screens share. Used by tests only.

import { fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { signIn } from "../../data/fake-supabase";
import { onboarded, setUpShell } from "../../data/test-shell";
import { ComingLater, testmeRoutes } from "./routes";

export const shell = setUpShell("testme");

// What HSK Speaking will pass in as its tab.
const Speaking = ({ level }: { level: number }) => (
  <p>The speaking test at HSK {level}</p>
);
const routes = testmeRoutes({ Mock: ComingLater, Speaking });
const Screens = () => useRoutes(routes);

// A learner at `level` who opens `path`, with what the history entry holds.
export async function open(level = 1, path = "/test", state?: unknown) {
  shell.server.profiles.set(shell.me, { ...onboarded(), hsk_level: level });
  await signIn(shell.client, shell.me);
  history.replaceState(state ?? null, "", path);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
}

export const button = (name: string | RegExp) =>
  screen.findByRole("button", { name });
export const click = async (name: string | RegExp) => {
  fireEvent.click(await button(name));
};
