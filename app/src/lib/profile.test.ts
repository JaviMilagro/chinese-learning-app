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

  test.each(["\u200b", "\u2060\u202e", "\u3164", "a\u0000b", "a\u007f"])(
    "rejects the invisible name or control character in %j",
    (input) => {
      expect(validateDisplayName(input)).toBeNull();
    },
  );

  test.each([
    ["Ana\tMaría", "Ana María"],
    ["Ana\nMaria", "Ana Maria"],
    ["Ana\r\nMaria", "Ana  Maria"],
    ["\tAna\n", "Ana"],
  ])("a tab or line break in %j counts as a space", (input, name) => {
    expect(validateDisplayName(input)).toBe(name);
  });

  test.each([
    ["maya", "M"],
    ["émile", "É"],
    ["\u200bana", "A"],
    [" 小明", "小"],
    ["👩‍👩‍👧 family", "👩‍👩‍👧"],
    ["🇪🇸 Ana", "🇪🇸"],
    ["   ", ""],
  ])("the initial of %j is %j", (name, initial) => {
    expect(initialOf(name)).toBe(initial);
  });
});
