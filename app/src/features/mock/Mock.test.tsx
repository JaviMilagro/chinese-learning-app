// Which paper /test/mock/:length opens. No paper is shipped yet.

import { act, render, screen } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { expect, test } from "vitest";
import { signIn } from "../../data/fake-supabase";
import { onboarded, setUpShell } from "../../data/test-shell";
import { mockRoutes } from "./routes";

const shell = setUpShell("mock");

function Screens() {
  return useRoutes([...mockRoutes, { path: "*", element: <h1>Elsewhere</h1> }]);
}

test.each(["full", "mini", "half"])(
  "with no paper for it, /test/mock/%s leads to the hub",
  async (length) => {
    shell.server.profiles.set(shell.me, onboarded());
    await act(() => signIn(shell.client, shell.me));
    history.replaceState(null, "", `/test/mock/${length}`);
    render(
      <BrowserRouter>
        <Screens />
      </BrowserRouter>,
    );
    await screen.findByRole("heading", { name: "Elsewhere" });
    expect(location.pathname + location.search).toBe("/test?tab=mock");
  },
);
