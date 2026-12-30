import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { fingerTap } from "../lib/test-touch";
import { RouteButton } from "./RouteButton";

afterEach(cleanup);

const draw = (sent: boolean) => {
  const onSend = vi.fn();
  render(<RouteButton dest="writing" sent={sent} onSend={onSend} />);
  return { onSend, button: screen.getByRole("button") };
};

test("one tap sends, and the second of a double tap does nothing", () => {
  const { onSend, button } = draw(false);
  expect(button).toHaveAccessibleName("Add to Writing");
  fireEvent.click(button, { detail: 2 });
  expect(onSend).not.toHaveBeenCalled();
  fireEvent.click(button, { detail: 1 });
  expect(onSend).toHaveBeenCalledOnce();
});

test("once sent it says so and does nothing, and keeps the focus", () => {
  const { onSend, button } = draw(true);
  expect(button).toHaveAccessibleName("Added to Writing");
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toBeEnabled();
  fireEvent.click(button);
  expect(onSend).not.toHaveBeenCalled();
});

test("a finger's second tap sends nothing", () => {
  const { onSend, button } = draw(false);
  fingerTap(button, 10_000);
  fingerTap(button, 10_150);
  expect(onSend).toHaveBeenCalledOnce();
});
