import { expect, test } from "vitest";
import { ofKind } from "./papers";

test("the papers of a level and a length, by their names", () => {
  const ids = ["hsk1-full-1", "hsk1-mini-1", "hsk2-full-1", "hsk1-full-2"];
  expect(ofKind(ids, 1, "full")).toEqual(["hsk1-full-1", "hsk1-full-2"]);
  expect(ofKind(ids, 2, "mini")).toEqual([]);
});
