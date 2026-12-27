import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useElapsed } from "./useElapsed";

afterEach(() => {
  vi.useRealTimers();
});

const run = () =>
  renderHook(({ running }) => useElapsed(running), {
    initialProps: { running: false },
  });

test("nothing is counted until it runs, and the last count stays", () => {
  vi.useFakeTimers();
  const { result, rerender } = run();
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(result.current).toBe(0);
  rerender({ running: true });
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(result.current).toBe(2);
  rerender({ running: false });
  expect(vi.getTimerCount()).toBe(0);
  expect(result.current).toBe(2);
});

test("the time is read from the clock, however late a tick comes", () => {
  vi.useFakeTimers();
  const { result, rerender } = run();
  rerender({ running: true });
  // A page in the background: a minute passes with no tick.
  vi.setSystemTime(Date.now() + 60_000);
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(result.current).toBe(61);
});
