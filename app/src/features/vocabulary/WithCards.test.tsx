// What stands in for a screen whose words have not been read.

import { act, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { WhenRead } from "./WithCards";

// docs/contracts/app.md, Routes: a part that is gone is for the app to say.
test("words that cannot be loaded are said once", () => {
  render(<WhenRead value="failed">{() => null}</WhenRead>);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "The words could not be loaded.",
  );
  // After a new version, the app's own message is enough.
  act(() => {
    dispatchEvent(new Event("vite:preloadError"));
  });
  expect(screen.queryByRole("alert")).toBeNull();
});
