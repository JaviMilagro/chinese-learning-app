import { expect, test } from "vitest";
import { outcomeOf } from "./outcome";

// docs/contracts/app.md, Offline.
test.each([
  [200, undefined, "sent"],
  [204, undefined, "sent"],
  [409, "23505", "sent"],
  [400, "P0001", "refused"],
  [400, "23514", "refused"],
  [400, "22P02", "refused"],
  [403, "42501", "refused"],
  [422, undefined, "refused"],
  [0, undefined, "retry"],
  [401, "PGRST301", "retry"],
  [401, "42501", "retry"],
  [403, undefined, "retry"],
  [400, undefined, "retry"],
  [400, "PGRST204", "retry"],
  [400, "42703", "retry"],
  [404, "PGRST202", "retry"],
  [409, "23503", "retry"],
  [429, undefined, "retry"],
  [500, "40001", "retry"],
  [503, undefined, "retry"],
] as const)("%i %s is %s", (status, code, outcome) => {
  expect(outcomeOf(code ? { status, code } : { status })).toBe(outcome);
});
