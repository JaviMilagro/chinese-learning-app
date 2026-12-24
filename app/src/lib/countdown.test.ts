import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { remainingSeconds, useCountdown } from "./countdown";

beforeEach(() => vi.useFakeTimers({ now: 0 }));
afterEach(() => vi.useRealTimers());

const tick = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

// docs/code-standards.md §1, countdown.
test("remainingSeconds rounds up and stops at 0", () => {
  expect(remainingSeconds(5000, 0)).toBe(5);
  expect(remainingSeconds(5000, 4999)).toBe(1);
  expect(remainingSeconds(5000, 9000)).toBe(0);
});

test("is right after the tab sleeps", () => {
  const { result } = renderHook(() => useCountdown(60_000));
  vi.setSystemTime(45_000);
  tick(1000);
  expect(result.current).toBe(14);
});

test("is the same on the next screen of a section", () => {
  const first = renderHook(() => useCountdown(60_000));
  tick(20_000);
  expect(first.result.current).toBe(40);
  first.unmount();
  expect(renderHook(() => useCountdown(60_000)).result.current).toBe(40);
});

test("calls onExpire exactly once and stops ticking", () => {
  const onExpire = vi.fn();
  const { result, rerender } = renderHook(() =>
    // A new function on every render, as a screen would pass.
    useCountdown(2000, () => {
      onExpire();
    }),
  );
  tick(1000);
  expect(onExpire).not.toHaveBeenCalled();
  tick(5000);
  rerender();
  expect(result.current).toBe(0);
  expect(onExpire).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

test("clears its timer on unmount", () => {
  const { unmount } = renderHook(() => useCountdown(60_000));
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
