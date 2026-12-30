// A game whose file is not there is not listed (docs/vocabulary.md 5.7).

import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { open } from "./testing";

vi.mock("../../lib/gameFiles", () => ({
  toneList: { there: false, load: () => Promise.resolve([]) },
  sentenceList: { there: () => false, load: () => Promise.resolve([]) },
}));

test("with no game file, Today's Games row names the two made from the words", async () => {
  await open(2);
  expect(
    await screen.findByRole("link", { name: "Games Bubbles · Pairs" }),
  ).toBeInTheDocument();
});

test("the Games screen then has no card for them", async () => {
  await open(2, "/vocabulary/games");
  expect(
    await screen.findByRole("link", { name: /^Pairs/ }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Tones|sentence/ })).toBeNull();
});

test("above the levels with words, Games leads to Vocabulary", async () => {
  await open(4, "/vocabulary/games");
  await screen.findByRole("tablist");
  expect(location.pathname).toBe("/vocabulary");
});

test.each(["/vocabulary/games/tones", "/vocabulary/games/sentences"])(
  "%s then leads to Vocabulary",
  async (path) => {
    await open(2, path);
    await screen.findByRole("tablist");
    expect(location.pathname).toBe("/vocabulary");
  },
);
