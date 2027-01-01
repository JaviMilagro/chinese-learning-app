// A reload on "Words I know" (docs/vocabulary.md 5.1), in the whole app. Not in
// a browser test: those run the development build, where React mounts every
// screen twice, and leaving the first mount stores the waiting screen.

import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { App } from "./App";
import { confirmUnstored, setUpShell } from "./data/test-shell";

const shell = setUpShell("reload");

test("the waiting screen stays unstored, with its Undo", async () => {
  await confirmUnstored(shell);
  history.replaceState(null, "", "/vocabulary/known");
  render(<App />);
  const undo = await screen.findByRole(
    "button",
    { name: "Undo last 10" },
    { timeout: 10_000 },
  );
  // Time in which a store at the start would have been sent.
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(shell.server.items(shell.me).size).toBe(0);
  expect(undo).toBeInTheDocument();
}, 20_000);
