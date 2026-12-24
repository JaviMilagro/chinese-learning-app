import { expect, test } from "vitest";
import { capitalize, count, duration, plural, rate } from "./format";

// docs/code-standards.md §1, format.
test.each([
  [75, "1:15"],
  [0, "0:00"],
  [1, "0:01"],
  [59.6, "1:00"],
  [3600, "60:00"],
  [-1, "0:00"],
  [-61, "0:00"],
  [Number.NaN, "0:00"],
  [Number.POSITIVE_INFINITY, "0:00"],
])("duration(%d) is %s", (seconds, text) => {
  expect(duration(seconds)).toBe(text);
});

test("counts have thousands separators", () => {
  expect(count(300)).toBe("300");
  expect(count(10940)).toBe("10,940");
});

test("plural", () => {
  expect(plural(1, "word")).toBe("1 word");
  expect(plural(0, "word")).toBe("0 words");
  expect(plural(1200, "character")).toBe("1,200 characters");
});

test("capitalize", () => {
  expect(capitalize("tomorrow")).toBe("Tomorrow");
  expect(capitalize("")).toBe("");
});

test.each([
  [0.75, "0.75×"],
  [0.8, "0.8×"],
  [1, "1×"],
])("rate(%d) is %s", (speed, label) => {
  expect(rate(speed)).toBe(label);
});
