import { expect, test } from "vitest";
import { MIC_SAID, refusal } from "./microphone";

test.each([
  ["NotAllowedError", "denied"],
  ["SecurityError", "denied"],
  ["NotReadableError", "busy"],
  ["AbortError", "busy"],
  ["NotFoundError", "none"],
] as const)("%s is %s", (name, trouble) => {
  expect(refusal(new DOMException("", name))).toBe(trouble);
});

test("each trouble says what can be done", () => {
  for (const said of Object.values(MIC_SAID))
    expect(said).toMatch(/try again|Try another/i);
});
