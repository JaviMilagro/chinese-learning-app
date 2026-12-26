import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useNow } from "./useNow";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-03-10T23:59:50"));
});
afterEach(() => {
  vi.useRealTimers();
});

const start = () =>
  renderHook(({ data }) => useNow(data), { initialProps: { data: 1 } });

test("the time is taken again when the day turns", () => {
  const { result } = start();
  const first = result.current;
  act(() => {
    vi.advanceTimersByTime(9_000);
  });
  expect(result.current).toBe(first);
  act(() => {
    vi.advanceTimersByTime(1_000);
  });
  expect(result.current.getDate()).toBe(11);
});

test("and when the data changes or the app is seen again", () => {
  const { result, rerender } = start();
  vi.setSystemTime(new Date("2026-03-10T23:59:55"));
  rerender({ data: 2 });
  expect(result.current.getSeconds()).toBe(55);
  vi.setSystemTime(new Date("2026-03-10T23:59:58"));
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(result.current.getSeconds()).toBe(58);
});
