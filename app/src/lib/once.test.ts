import { afterEach, expect, test, vi } from "vitest";
import { once, tapCounts } from "./once";

afterEach(() => {
  vi.restoreAllMocks();
});

// A click as a browser sends it, at this time, after a press of this pointer.
function clicked(at: number, pointerType: string, detail = 1) {
  vi.spyOn(performance, "now").mockReturnValue(at);
  window.dispatchEvent(new PointerEvent("pointerdown", { pointerType }));
  window.dispatchEvent(new MouseEvent("click", { detail }));
  const act = vi.fn();
  once(act)(detail);
  return act.mock.calls.length === 1;
}

test("the second click in a row does nothing", () => {
  expect(clicked(1000, "mouse")).toBe(true);
  expect(clicked(2000, "mouse", 2)).toBe(false);
});

test("a tap of a finger soon after another does nothing", () => {
  expect(clicked(5000, "touch")).toBe(true);
  expect(clicked(5150, "touch")).toBe(false);
  // Counted from the one taken: the one left out does not hold it back.
  expect(clicked(5450, "touch")).toBe(true);
});

test("tapping every 300 ms, every other tap gets through", () => {
  const got = [0, 300, 600, 900, 1200].map((at) =>
    clicked(20000 + at, "touch"),
  );
  expect(got).toEqual([true, false, true, false, true]);
});

test("a mouse and the keyboard are not held back by the time", () => {
  expect(clicked(9000, "mouse")).toBe(true);
  expect(clicked(9100, "mouse")).toBe(true);
  expect(clicked(9200, "touch", 0)).toBe(true);
});

test("a tap on a neighbour soon after one is a choice of its own", () => {
  const row = document.createElement("div");
  const [first, second] = ["a", "b"].map(() =>
    row.appendChild(document.createElement("button")),
  ) as [HTMLButtonElement, HTMLButtonElement];
  const taps = (at: number, button: HTMLButtonElement) => {
    vi.spyOn(performance, "now").mockReturnValue(at);
    button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    window.dispatchEvent(
      new PointerEvent("pointerdown", { pointerType: "touch" }),
    );
    let counted = false;
    button.onclick = () => {
      counted = tapCounts(1, button);
    };
    button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    return counted;
  };
  document.body.append(row);
  expect(taps(40000, first)).toBe(true);
  expect(taps(40100, second)).toBe(true);
  // The same one again is a double tap.
  expect(taps(40200, second)).toBe(false);
  expect(taps(40250, first)).toBe(true);
  row.remove();
});
