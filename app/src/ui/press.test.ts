import { afterEach, expect, test, vi } from "vitest";
import { SETTLE_MS, swallowSecondClick } from "./press";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const second = () => {
  const click = new MouseEvent("click", { detail: 2, cancelable: true });
  document.body.dispatchEvent(click);
  return click.defaultPrevented;
};

test("a second click is swallowed for a moment only", () => {
  vi.useFakeTimers();
  swallowSecondClick();
  expect(second()).toBe(true);
  vi.advanceTimersByTime(SETTLE_MS);
  expect(second()).toBe(false);
});

// Its timer can fire after a test file's page is gone.
test("the wait ends quietly where the page has gone", () => {
  vi.useFakeTimers();
  swallowSecondClick();
  vi.stubGlobal("document", undefined);
  expect(() => vi.advanceTimersByTime(SETTLE_MS)).not.toThrow();
  vi.unstubAllGlobals();
  expect(second()).toBe(false);
});
