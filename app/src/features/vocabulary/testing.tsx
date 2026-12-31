// What the tests of the Vocabulary screens share. Used by tests only.

import { fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { signIn } from "../../data/fake-supabase";
import { onboarded, setUpShell } from "../../data/test-shell";
import { wordsOfLevel, type Card } from "../../lib/words";
import { vocabularyRoutes } from "./routes";

export const shell = setUpShell("vocabulary");

export const Screens = () => useRoutes(vocabularyRoutes);

// A learner at `level` who opens `path`, with what a screen before handed on.
export async function open(
  level = 1,
  path = "/vocabulary",
  state?: object,
  highest = onboarded().highest_unlocked_level,
) {
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    hsk_level: level,
    highest_unlocked_level: highest,
  });
  await signIn(shell.client, shell.me);
  history.replaceState(state && { usr: state, key: "before" }, "", path);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
}

export const click = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
export const heading = () =>
  screen.getByRole("heading", { level: 1 }).textContent;

// A stored row nothing has happened to yet.
export const blank = (item_key: string) => ({
  kind: "word" as const,
  item_key,
  level: 1,
  source: "level" as const,
  saved_at: null,
  saved_at_level: null,
  snapshot: null,
  started_at: null,
  reps: 0,
  interval_days: 0,
  ease: 2.5,
  lapses: 0,
  last_rating: null,
  last_reviewed_at: null,
  due_at: null,
});

// Every card with a recording, by the path of its clip.
export const cardsByClip = async (
  levels: readonly number[],
): Promise<ReadonlyMap<string, Card>> =>
  new Map(
    (await Promise.all(levels.map(wordsOfLevel)))
      .flat()
      .map((card) => [card.audio.word ?? "", card]),
  );

// The word of the clip that last played.
export function lastHeard(
  cards: ReadonlyMap<string, Card>,
  played: readonly string[],
): Card {
  const card = cards.get(played.at(-1) ?? "");
  if (!card) throw new Error(`no clip of a word: ${String(played)}`);
  return card;
}
