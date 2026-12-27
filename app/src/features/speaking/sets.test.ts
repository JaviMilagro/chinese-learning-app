// Which set of speaking a level has.

import { renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { hasSet, useSet } from "./sets";

vi.mock("./set-files", () => ({
  files: {
    "/content/speaking/hsk3-1.json": () => Promise.resolve({ setId: "hsk3-1" }),
    "/content/speaking/hsk4-1.json": () => Promise.reject(new Error("gone")),
  },
}));

test.each([
  [3, true, { setId: "hsk3-1" }],
  [4, true, null],
])("the set of level %i is read, or said to fail", async (level, has, read) => {
  expect(hasSet(level)).toBe(has);
  const { result } = renderHook(() => useSet(level));
  expect(result.current).toBeUndefined();
  await waitFor(() => {
    expect(result.current).toEqual(read);
  });
});

test("a level without a set has none", () => {
  expect(hasSet(5)).toBe(false);
});
