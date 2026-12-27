import { render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { orbTones } from "../lib/theme";
import { NeuralOrb } from "./NeuralOrb";

// The colour of the lines of the last frame, which tells the mode drawn.
let drawn: string[];
let frames: FrameRequestCallback[];
let cancelled: number[];
let still: boolean;
let changed: (() => void) | undefined;

beforeEach(() => {
  drawn = [];
  frames = [];
  cancelled = [];
  still = false;
  changed = undefined;
  const gradient = { addColorStop: vi.fn() };
  const ctx = new Proxy(
    {},
    {
      get: (_, name) =>
        String(name).startsWith("create") ? () => gradient : vi.fn(),
      set: (_, name, value) => {
        if (name === "strokeStyle" && typeof value === "string")
          drawn.push(value);
        return true;
      },
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    ctx as never,
  );
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((frame) =>
    frames.push(frame),
  );
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    cancelled.push(id);
  });
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return still;
    },
    addEventListener: (_: string, listener: () => void) => {
      changed = listener;
    },
    removeEventListener: () => {
      changed = undefined;
    },
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// The lines drawn since the last call, by the mode whose colour they have.
function modes() {
  const found = drawn.map((colour) =>
    Object.entries(orbTones).find(([, tone]) => colour.includes(tone.edge)),
  );
  drawn = [];
  return [...new Set(found.map((one) => one?.[0]))];
}

const frame = (time: number) => frames.at(-1)?.(time);

test("it draws frame after frame in the mode it is told, until it goes", () => {
  const view = render(<NeuralOrb size={40} mode="idle" />);
  expect(modes()).toEqual(["idle"]);
  frame(100);
  expect(modes()).toEqual(["idle"]);
  const waiting = frames.length;
  view.rerender(<NeuralOrb size={40} mode="offline" />);
  // The same animation goes on: nothing is started anew.
  expect([frames.length, modes()]).toEqual([waiting, []]);
  frame(200);
  expect(modes()).toEqual(["offline"]);
  view.unmount();
  expect(cancelled).toContain(frames.length);
});

test("a fast screen turns it no faster", () => {
  render(<NeuralOrb size={40} mode="idle" />);
  frame(100);
  modes();
  frame(108);
  expect(modes()).toEqual([]);
  frame(116);
  expect(modes()).toEqual(["idle"]);
});

test("it stands still for less motion, and still shows its mode", () => {
  still = true;
  const view = render(<NeuralOrb size={40} mode="user" />);
  expect([frames.length, modes()]).toEqual([0, ["user"]]);
  view.rerender(<NeuralOrb size={40} mode="muted" />);
  expect([frames.length, modes()]).toEqual([0, ["muted"]]);
  still = false;
  changed?.();
  expect(frames).toHaveLength(1);
});

test("it is hidden from a screen reader, and takes a canvas that cannot draw", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const view = render(<NeuralOrb size={40} mode="idle" />);
  expect(view.container.firstElementChild).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(frames).toHaveLength(0);
});
