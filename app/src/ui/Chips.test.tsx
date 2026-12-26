import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { Chips } from "./Chips";

test("a row of choices is named, and says which is picked", () => {
  const picked = vi.fn();
  render(
    <Chips
      label="Level"
      options={[
        [null, "All"],
        ["1", "HSK 1"],
      ]}
      value={null}
      onPick={picked}
    />,
  );
  const group = screen.getByRole("group", { name: "Level" });
  const all = screen.getByRole("button", { name: "All", pressed: true });
  const one = screen.getByRole("button", { name: "HSK 1", pressed: false });
  expect(group).toContainElement(all);
  expect(group).toContainElement(one);
  fireEvent.click(one);
  // The current one too: the screen says what that does.
  fireEvent.click(all);
  expect(picked.mock.calls).toEqual([["1"], [null]]);
});
