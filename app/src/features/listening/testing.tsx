// What the tests of the Listening screens share. Used by tests only.

import { act, render } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { signIn } from "../../data/fake-supabase";
import { toUpdateRow } from "../../data/rows";
import { onboarded, setUpShell } from "../../data/test-shell";
import { NEW_STATE, type SrsState } from "../../lib/srs";
import { listeningRoutes } from "./routes";

export const shell = setUpShell("listening");

// The stored row of a clip completed earlier.
export function completed(id: string, state: Partial<SrsState> = {}) {
  shell.server.items(shell.me).set(`clip ${id}`, {
    ...toUpdateRow({
      ...NEW_STATE,
      kind: "clip",
      itemKey: id,
      level: Number(id.charAt(3)),
      startedAt: "2026-01-01T10:00:00+00:00",
      ...state,
    }),
    source: "level",
    saved_at: null,
    saved_at_level: null,
    snapshot: null,
  });
}

function Screens() {
  return useRoutes([
    ...listeningRoutes,
    { path: "*", element: <h1>Elsewhere</h1> },
  ]);
}

// A learner at `level` who opens `path`.
export async function open(level = 1, path = "/listening", highest = 3) {
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    hsk_level: level,
    highest_unlocked_level: highest,
  });
  await act(() => signIn(shell.client, shell.me));
  history.replaceState(null, "", path);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
}
