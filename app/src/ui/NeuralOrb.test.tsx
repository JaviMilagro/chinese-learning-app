import { render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { colors, orbTones, type OrbMode } from "../lib/theme";
import { NeuralOrb } from "./NeuralOrb";

// What a frame put on the canvas.
interface Drawn {
  // The colours of its lines, one entry for each.
  lines: string[];
  // Where its dots stand.
  dots: number[][];
  // How much of the last picture the wash covered.
  wash: number[];
  sparks: number;
  // The colours it filled with: the dots'.
  fills: string[];
}

const blank = (): Drawn => ({
  lines: [],
  dots: [],
  wash: [],
  sparks: 0,
  fills: [],
});

let drawn: Drawn;
let stops: unknown[];
let transform: unknown[];
let frames: Map<number, FrameRequestCallback>;
let asked: number;
let still: boolean;
let listeners: Set<() => void>;
let inView: ((shown: boolean) => void) | undefined;
let watched: Element | undefined;

beforeEach(() => {
  drawn = blank();
  stops = [];
  transform = [];
  frames = new Map();
  asked = 0;
  still = false;
  watched = undefined;
  listeners = new Set();
  const gradient = {
    addColorStop: (_: number, colour: string) => stops.push(colour),
  };
  let alpha = 1;
  const ctx = {
    set globalAlpha(value: number) {
      alpha = value;
    },
    set strokeStyle(value: unknown) {
      if (typeof value === "string") drawn.lines.push(value);
    },
    set fillStyle(value: unknown) {
      if (typeof value === "string") drawn.fills.push(value);
    },
    setTransform: (...args: unknown[]) => (transform = args),
    fillRect: () => {
      // The wash is the frame's first rectangle, the light its second.
      drawn.wash.push(alpha);
    },
    arc: (x: number, y: number) => drawn.dots.push([x, y]),
    createRadialGradient: () => gradient,
    createLinearGradient: () => {
      drawn.sparks++;
      return gradient;
    },
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    ctx as never,
  );
  // The same ball each time, and a new spark whenever a mode can have one.
  vi.spyOn(Math, "random").mockReturnValue(0);
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((frame) => {
    frames.set(++asked, frame);
    return asked;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    frames.delete(id);
  });
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return still;
    },
    addEventListener: (_: string, listener: () => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_: string, listener: () => void) => {
      listeners.delete(listener);
    },
  }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(tell: (entries: { isIntersecting: boolean }[]) => undefined) {
        inView = (isIntersecting) => {
          tell([{ isIntersecting }]);
        };
      }
      observe = (element: Element) => {
        watched = element;
      };
      disconnect = () => {
        inView = undefined;
      };
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// What was drawn since the last call.
function take() {
  const found = drawn;
  drawn = blank();
  return found;
}

// The screen shows its next frame at this time.
function frame(time: number) {
  const due = [...frames.values()];
  frames.clear();
  for (const run of due) run(time);
}

// The modes whose colour the lines have.
const modes = ({ lines }: Drawn) => [
  ...new Set(
    lines.map(
      (colour) =>
        Object.entries(orbTones).find(([, tone]) =>
          colour.includes(tone.edge),
        )?.[0],
    ),
  ),
];

// A second of a screen of so many Hz, and one frame a little after it: the
// pictures drawn in the second, and the last one.
function second(rate: number) {
  let count = 0;
  take();
  for (let i = 0; i <= rate; i++) {
    frame(1000 + (i * 1000) / rate);
    if (take().dots.length) count++;
  }
  frame(2040);
  return { count, last: take() };
}

const canvasOf = (view: ReturnType<typeof render>) => {
  const canvas = view.container.querySelector("canvas");
  if (!canvas) throw new Error("no canvas");
  return canvas;
};

test("it draws frame after frame in the mode it is told, until it goes", () => {
  const view = render(<NeuralOrb size={40} mode="idle" />);
  expect(modes(take())).toEqual(["idle"]);
  frame(100);
  frame(140);
  expect(modes(take())).toEqual(["idle"]);
  const waiting = asked;
  view.rerender(<NeuralOrb size={40} mode="offline" />);
  // The same animation goes on: nothing is started anew.
  expect([asked, take().lines]).toEqual([waiting, []]);
  frame(180);
  expect(modes(take())).toEqual(["offline"]);
  view.unmount();
  expect([frames.size, listeners.size, inView]).toEqual([0, 0, undefined]);
});

test.each([60, 90, 120, 144])(
  "on a screen of %i Hz it draws about thirty frames a second, at one speed",
  (rate) => {
    const view = render(<NeuralOrb size={40} mode="idle" />);
    const usual = second(60).last.dots;
    view.unmount();
    render(<NeuralOrb size={40} mode="idle" />);
    const { count, last } = second(rate);
    expect(count).toBeGreaterThanOrEqual(28);
    expect(count).toBeLessThanOrEqual(31);
    // Each dot within a tenth of a pixel of where it is at 60 Hz.
    last.dots.forEach(([x = 0, y = 0], i) => {
      expect(
        Math.hypot(x - (usual[i]?.[0] ?? 0), y - (usual[i]?.[1] ?? 0)),
      ).toBeLessThan(0.1);
    });
  },
);

test("after a stall it goes on from nearby, not where it would have been", () => {
  const moved = (gap: number) => {
    const view = render(<NeuralOrb size={40} mode="idle" />);
    frame(100);
    take();
    frame(100 + gap);
    const { dots } = take();
    view.unmount();
    return dots;
  };
  expect(moved(60_000)).toEqual(moved(100));
});

const MODES = Object.keys(orbTones) as OrbMode[];

test.each(MODES)("%s has its colour, and sparks or none", (mode) => {
  render(<NeuralOrb size={40} mode={mode} />);
  frame(100);
  frame(140);
  take();
  stops = [];
  frame(180);
  const found = take();
  // Some modes share the colour of their lines, not that of their light too.
  expect(found.lines).toContainEqual(
    expect.stringContaining(orbTones[mode].edge),
  );
  expect(stops[0]).toContain(orbTones[mode].glow);
  expect(found.sparks > 0).toBe(mode !== "sleeping");
});

test("the busier a mode, the further it moves", () => {
  const moved = (mode: OrbMode) => {
    const view = render(<NeuralOrb size={40} mode={mode} />);
    const [, [x = 0, y = 0] = []] = take().dots;
    frame(100);
    frame(140);
    const [, [toX = 0, toY = 0] = []] = take().dots;
    view.unmount();
    return Math.hypot(toX - x, toY - y);
  };
  expect(moved("sleeping")).toBeGreaterThan(0);
  expect(moved("idle")).toBeGreaterThan(moved("sleeping"));
  expect(moved("thinking")).toBeGreaterThan(moved("idle"));
});

test("sparks leave a trail: the wash lets some of the last frame through", () => {
  const washed = (mode: OrbMode) => {
    const view = render(<NeuralOrb size={40} mode={mode} />);
    frame(100);
    take();
    frame(140);
    const [wash] = take().wash;
    view.unmount();
    return wash;
  };
  expect(washed("idle")).toBeGreaterThan(0.4);
  expect(washed("idle")).toBeLessThan(1);
  expect(washed("sleeping")).toBe(1);
});

// The last number of a colour: how solid it is.
const solid = (colour: unknown) =>
  Number(/([\d.]+)\)$/.exec(String(colour))?.[1]);

// How heavy it looks in the end, when painted this solid over and over and
// washed this much before each time.
const heavy = (alpha: number, wash: number) =>
  alpha / (1 - (1 - wash) * (1 - alpha));

test("a frame of two ticks looks as heavy as the drawing's two of one", () => {
  // What a frame painted: its first link, first dot, light and spark.
  const painted = () => {
    const found = take();
    const [light, , , head] = stops.splice(0);
    const [wash = 0] = found.wash;
    const [, dot] = found.fills;
    return [found.lines[0], dot, light, head].map((colour) =>
      heavy(solid(colour), wash),
    );
  };
  render(<NeuralOrb size={40} mode="idle" />);
  // The first picture is one tick's, painted as the drawing paints.
  const first = take();
  const [wash = 0] = first.wash;
  const drawing = [first.lines[0], first.fills[1], stops.splice(0)[0]].map(
    (colour) => heavy(solid(colour), wash),
  );
  frame(100);
  frame(133);
  const two = painted();
  // A spark's head, which the first picture has none of.
  drawing.push(heavy(0.9, 0.4));
  for (const [i, weight] of two.entries())
    expect(Math.abs(weight - (drawing[i] ?? 0))).toBeLessThan(0.02);
});

test("it watches its own canvas to know whether it is in view", () => {
  const view = render(<NeuralOrb size={40} mode="idle" />);
  expect(watched).toBe(view.container.querySelector("canvas"));
});

test("the light behind it fades to clear white", () => {
  render(<NeuralOrb size={40} mode="user" />);
  expect(stops).toContain(`${colors.card}00`);
});

test("it stands still for less motion, clean in the colour of its mode", () => {
  const view = render(<NeuralOrb size={40} mode="user" />);
  frame(100);
  frame(140);
  take();
  still = true;
  for (const tell of listeners) tell();
  for (const mode of ["user", "agent", "muted"] as const) {
    view.rerender(<NeuralOrb size={40} mode={mode} />);
    if (mode === "user") for (const tell of listeners) tell();
    const found = take();
    // Nothing of the picture before is left: a full wash and no old sparks.
    expect([found.wash[0], found.sparks, modes(found)]).toEqual([1, 0, [mode]]);
  }
  expect(frames.size).toBe(0);
});

test("less motion switched off and on again leaves one animation", () => {
  render(<NeuralOrb size={40} mode="idle" />);
  for (const asks of [false, false, true, false]) {
    still = asks;
    for (const tell of listeners) tell();
    expect(frames.size).toBe(asks ? 0 : 1);
  }
});

test("nothing is drawn while it is out of view", () => {
  const view = render(<NeuralOrb size={40} mode="idle" />);
  inView?.(true);
  expect(frames.size).toBe(1);
  inView?.(false);
  expect(frames.size).toBe(0);
  take();
  still = true;
  view.rerender(<NeuralOrb size={40} mode="user" />);
  for (const tell of listeners) tell();
  expect(take().dots).toEqual([]);
  still = false;
  inView?.(true);
  expect([frames.size, modes(take())]).toEqual([1, ["user"]]);
});

test.each([
  [1, 1],
  [2, 2],
  [3, 2],
])("on a screen of %ix its canvas is drawn at %ix", (screen, sharp) => {
  vi.stubGlobal("devicePixelRatio", screen);
  const canvas = canvasOf(render(<NeuralOrb size={40} mode="idle" />));
  expect([canvas.width, canvas.height]).toEqual([40 * sharp, 40 * sharp]);
  expect(transform).toEqual([sharp, 0, 0, sharp, 0, 0]);
});

test.each([
  [116, 124],
  [184, 192],
  [196, 208],
])("a picture of %i px has its ring around it, %i px in all", (size, outer) => {
  const view = render(<NeuralOrb size={size} mode="idle" />);
  const { style } = view.container.firstElementChild as HTMLElement;
  expect([style.width, style.borderWidth]).toEqual([
    `${String(outer)}px`,
    `${String((outer - size) / 2)}px`,
  ]);
});

test("a new size is drawn anew, with one animation", () => {
  const view = render(<NeuralOrb size={40} mode="idle" />);
  const few = take().dots.length;
  view.rerender(<NeuralOrb size={80} mode="idle" />);
  expect(canvasOf(view).width).toBe(80);
  expect(take().dots.length).toBeGreaterThan(few);
  expect([frames.size, listeners.size]).toEqual([1, 1]);
});

test("it is hidden from a screen reader, and takes a canvas that cannot draw", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const view = render(<NeuralOrb size={40} mode="idle" />);
  expect(view.container.firstElementChild).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(frames.size).toBe(0);
});
