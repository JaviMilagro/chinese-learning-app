import { describe, expect, test } from "vitest";
import { initialOf, validateDisplayName } from "./profile";

describe("docs/account.md, display name", () => {
  test.each([
    ["  Maya  ", "Maya"],
    ["小明", "小明"],
    ["👩‍👩‍👧", "👩‍👩‍👧"],
    ["名".repeat(40), "名".repeat(40)],
    ["😀".repeat(40), "😀".repeat(40)],
  ])("accepts %j", (input, name) => {
    expect(validateDisplayName(input)).toBe(name);
  });

  test.each(["", "   ", "\n\t", "a".repeat(41), "😀".repeat(41)])(
    "rejects %j",
    (input) => {
      expect(validateDisplayName(input)).toBeNull();
    },
  );

  test.each([
    ["maya", "m"],
    [" 小明", "小"],
    ["👩‍👩‍👧 family", "👩‍👩‍👧"],
    ["🇪🇸 Ana", "🇪🇸"],
    ["   ", ""],
  ])("the initial of %j is %j", (name, initial) => {
    expect(initialOf(name)).toBe(initial);
  });
});
