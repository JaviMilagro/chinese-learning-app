import { afterEach, expect, test, vi } from "vitest";
import { opensAgain } from "./opens";

afterEach(() => {
  vi.unstubAllEnvs();
});

const noon = new Date("2026-03-10T12:00:00Z");

test.each([
  // East of Greenwich the next UTC midnight is on the next day.
  ["Europe/Madrid", /^It opens again tomorrow at 0?1:00.*\.$/u],
  ["UTC", /^It opens again tomorrow at (00|12):00.*\.$/u],
  // West of it, still this evening.
  ["America/New_York", /^It opens again at (20|0?8):00.*\.$/u],
])("in %s the day of the next opening is said", (zone, words) => {
  vi.stubEnv("TZ", zone);
  expect(opensAgain(undefined, noon)).toMatch(words);
});

test("the time the server gave is the one said", () => {
  vi.stubEnv("TZ", "UTC");
  expect(opensAgain("2026-03-10T17:45:00Z", noon)).toMatch(
    /^It opens again at (17|0?5):45.*\.$/u,
  );
});
