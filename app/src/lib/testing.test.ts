import { expect, it } from "vitest";
import { against, rates } from "./testing";

it("an item never drawn has a rate of none", () => {
  const share = rates(4, () => ["a"]);
  expect(share("a")).toBe(1);
  expect(share("b")).toBe(0);
});

it("counts an id of no kind apart, and against one when no new word came", () => {
  const share = against(4, new Map(), () => ["a"]);
  expect(share("?")).toBe(4);
  expect(share("mastered")).toBe(0);
});
