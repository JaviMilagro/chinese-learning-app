import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { SectionTimer } from "./SectionTimer";

beforeEach(() => {
  vi.useFakeTimers();
});

const wait = (seconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
const timer = () => screen.getByRole("timer");

test("it counts to its deadline, and warns at each threshold", async () => {
  render(<SectionTimer deadline={Date.now() + 301_000} warnings={[300, 60]} />);
  expect(timer().textContent).toBe("5:01");
  expect(timer().dataset.warning).toBeUndefined();
  expect(screen.getByRole("status").textContent).toBe("");
  await wait(1);
  expect(timer().dataset.warning).toBe("1");
  expect(screen.getByRole("status").textContent).toBe("Under 5:00 left");
  await wait(240);
  expect(timer().dataset.warning).toBe("2");
  expect(screen.getByRole("status").textContent).toBe("Under 1:00 left");
  await wait(90);
  expect(timer().textContent).toBe("0:00");
});
