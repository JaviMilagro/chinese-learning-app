// What the tests of the Writing screens share. Used by tests only.

import { fireEvent, render } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { signIn } from "../../data/fake-supabase";
import { onboarded, setUpShell } from "../../data/test-shell";
import { writingRoutes } from "./routes";
import { button } from "../../lib/test-media";

export const shell = setUpShell("writing");

const Screens = () => useRoutes(writingRoutes);

// A learner at `level` who opens `path`, on a history entry in `state` (the
// router keeps a screen's own under `usr`).
export async function open(
  level = 2,
  path = "/writing",
  highest = 3,
  state: unknown = null,
) {
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    hsk_level: level,
    highest_unlocked_level: highest,
  });
  await signIn(shell.client, shell.me);
  history.replaceState(state, "", path);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
}

// A character the learner has studied, as the server keeps it.
export function store(
  char: string,
  due: string,
  more: {
    rating?: "again" | "hard" | "good" | "easy" | null;
    source?: "level" | "saved_from_test";
    started?: boolean;
    level?: number;
  } = {},
) {
  const { rating = "good", source = "level", started = true } = more;
  shell.server.items(shell.me).set(`character ${char}`, {
    kind: "character",
    item_key: char,
    level: more.level ?? 2,
    source,
    saved_at: null,
    saved_at_level: null,
    snapshot: null,
    started_at: started ? "2026-03-01T00:00:00+00:00" : null,
    reps: started ? 1 : 0,
    interval_days: started ? 2 : 0,
    ease: 2.5,
    lapses: 0,
    last_rating: started ? rating : null,
    last_reviewed_at: started ? "2026-03-01T00:00:00+00:00" : null,
    due_at: started ? due : null,
  });
}

export { button };
export const click = (name: string | RegExp) => {
  fireEvent.click(button(name));
};
// What the address says of `name`.
export const param = (name: string) =>
  new URLSearchParams(window.location.search).get(name);
