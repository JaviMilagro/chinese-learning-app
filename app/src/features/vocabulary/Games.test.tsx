// A game whose file is not there is not listed (docs/vocabulary.md 5.7).

import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { open } from "./testing";

vi.mock("../../lib/gameFiles", () => ({
  toneList: { there: false, load: () => Promise.resolve([]) },
  sentenceList: { there: () => false, load: () => Promise.resolve([]) },
}));

test("with no game to play, Today has no Games row", async () => {
  await open(2);
  await screen.findByRole("tablist");
  await screen.findByText("HSK 2 word list");
  expect(screen.queryByRole("link", { name: /Games/ })).toBeNull();
});

test.each([
  "/vocabulary/games",
  "/vocabulary/games/tones",
  "/vocabulary/games/sentences",
])("%s then leads to Vocabulary", async (path) => {
  await open(2, path);
  await screen.findByRole("tablist");
  expect(location.pathname).toBe("/vocabulary");
});
