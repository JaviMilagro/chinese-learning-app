import { expect, test } from "vitest";
import { outcomeOf } from "./outcome";

// docs/contracts/app.md, Offline.
test.each([
  [200, undefined, "sent"],
  [204, undefined, "sent"],
  [400, "P0001", "refused"],
  [400, "23514", "refused"],
  [400, "22P02", "refused"],
  [403, "42501", "refused"],
  [409, "23505", "refused"],
  [409, "23503", "refused"],
  [500, "21000", "refused"],
  [422, undefined, "refused"],
  [0, undefined, "retry"],
  [401, "PGRST301", "retry"],
  [401, "42501", "retry"],
  [403, undefined, "retry"],
  [400, undefined, "retry"],
  [400, "PGRST204", "retry"],
  [400, "42703", "retry"],
  [404, "PGRST202", "retry"],
  [409, undefined, "retry"],
  [429, undefined, "retry"],
  [500, "40001", "retry"],
  [503, undefined, "retry"],
] as const)("%i %s is %s", (status, code, outcome) => {
  const error = code ? { code } : null;
  expect(outcomeOf({ status, error })).toBe(outcome);
});

test("a 2xx the client could not read is not sent", () => {
  // postgrest-js reports a 200 HTML page as an error without a code.
  expect(outcomeOf({ status: 200, error: {} })).toBe("retry");
});
