// docs/contracts/app.md, A new version: what stands for a screen that never
// showed, so that the page may be loaded again in its place.

import { render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ErrorScreen } from "./ErrorScreen";
import { WhenRead } from "./WhenRead";

const app = vi.hoisted(() => ({ useNeverShown: vi.fn() }));
vi.mock("../lib/update", () => app);

function Gone(): never {
  throw new Error("gone");
}

test("the crash screen stands for one", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  render(
    <ErrorScreen>
      <Gone />
    </ErrorScreen>,
  );
  expect(app.useNeverShown).toHaveBeenCalledWith();
});

test.each([
  ["failed", true],
  [undefined, false],
  ["read", false],
])("what was read as %s stands for one: %s", (value, never) => {
  app.useNeverShown.mockClear();
  render(
    <WhenRead value={value} failure="Not read.">
      {() => null}
    </WhenRead>,
  );
  expect(app.useNeverShown).toHaveBeenLastCalledWith(never);
});
