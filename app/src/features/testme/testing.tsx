// What the tests of the Test Me screens share. Used by tests only.

import { render } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { signIn } from "../../data/fake-supabase";
import { onboarded, setUpShell } from "../../data/test-shell";
import { ComingLater, SpeakingLater, testmeRoutes } from "./routes";

export const shell = setUpShell("testme");

const routes = testmeRoutes({ Mock: ComingLater, Speaking: SpeakingLater });
const Screens = () => useRoutes(routes);

// A learner at `level` who opens `path`.
export async function open(level = 1, path = "/test") {
  shell.server.profiles.set(shell.me, { ...onboarded(), hsk_level: level });
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", path);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
}
