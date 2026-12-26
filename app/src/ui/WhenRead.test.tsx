// What stands in for a screen whose file has not been read.

import { act, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { WhenRead } from "./WhenRead";

// docs/contracts/app.md, Routes: a part that is gone is for the app to say.
test("a file that cannot be loaded is said once", () => {
  render(
    <WhenRead value="failed" failure="The stories could not be loaded.">
      {() => null}
    </WhenRead>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "The stories could not be loaded.",
  );
  // After a new version, the app's own message is enough.
  act(() => {
    dispatchEvent(new Event("vite:preloadError"));
  });
  expect(screen.queryByRole("alert")).toBeNull();
});
