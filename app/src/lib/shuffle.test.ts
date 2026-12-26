import { expect, test } from "vitest";
import { shuffled } from "./shuffle";

test("each place is drawn from those not yet fixed", () => {
  const list = ["a", "b", "c", "d"];
  // Always the first: what is last moves to the front, one place at a time.
  expect(shuffled(list, () => 0)).toEqual(["b", "c", "d", "a"]);
  // Always the last: nothing moves.
  expect(shuffled(list, () => 0.999)).toEqual(list);
  expect(list).toEqual(["a", "b", "c", "d"]);
});
