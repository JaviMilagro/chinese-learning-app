// What a sending says while it takes long (docs/contracts/app.md, A server that
// sleeps).

import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { WAKING } from "../../data/open";
import { sleepingServer } from "../../data/test-sleeping";
import { SlowSending } from "./Trouble";

test("an answer being sent to a server that sleeps says so, and can be given up", async () => {
  sleepingServer();
  render(<SlowSending onCancel={() => undefined} />);
  expect(
    await screen.findByText(WAKING, undefined, { timeout: 5000 }),
  ).toBeDefined();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDefined();
});
