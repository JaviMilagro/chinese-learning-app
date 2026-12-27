// The writing box with the real library and the real strokes: strokes are drawn
// with the mouse along the data's own medians.

import { act, fireEvent, render, screen } from "@testing-library/react";
import HanziWriter from "hanzi-writer";
import { useEffect } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { load, type StrokeData } from "../lib/strokes";
import { HanziWriterBox } from "./HanziWriterBox";
import {
  useHanziWriter,
  type WriterEvents,
  type WriterMode,
} from "./useHanziWriter";

// jsdom lays nothing out, so the box keeps its own first size.
const SIZE = 288;
const at = HanziWriter.getScalingTransform(SIZE, SIZE, SIZE * 0.075);
let resize: () => void = () => undefined;
const disconnect = vi.fn();
const observe = vi.fn();

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

let writer: ReturnType<typeof useHanziWriter>;
function Box(props: { char: string; mode: WriterMode } & WriterEvents) {
  const { char, ...options } = props;
  const current = useHanziWriter(char, options);
  // For the test to command it.
  useEffect(() => {
    writer = current;
  });
  return <HanziWriterBox writer={current} label="Trace the character" />;
}

async function open(mode: WriterMode, char = "人") {
  const events = {
    onCorrect: vi.fn(),
    onMistake: vi.fn(),
    onComplete: vi.fn(),
  };
  // Waited for by itself: the first load of the strokes' file can take longer
  // than the drawing is polled for, on a busy computer.
  const data = await load(char);
  const view = render(<Box char={char} mode={mode} {...events} />);
  await vi.waitFor(() => {
    expect(drawing()).not.toBeNull();
  });
  return { ...view, ...events, data };
}

const drawing = () => screen.queryByRole("img")?.querySelector("svg") ?? null;

// Hanzi Writer draws and fades on animation frames.
const settle = () => act(() => new Promise((done) => setTimeout(done, 100)));

async function draw(points: number[][]) {
  const [first = [], ...rest] = points.map(([x = 0, y = 0]) => [
    x * at.scale + at.x,
    SIZE - at.y - y * at.scale,
  ]);
  const target = drawing();
  if (!target) throw new Error("no drawing");
  const mouse = ([clientX = 0, clientY = 0]: number[]) => ({
    clientX,
    clientY,
  });
  await settle();
  fireEvent.mouseDown(target, mouse(first));
  for (const point of rest) fireEvent.mouseMove(target, mouse(point));
  fireEvent.mouseUp(document);
  await settle();
}
const median = (data: StrokeData, stroke: number) => data.medians[stroke] ?? [];
// The stroke made from its end: never right.
const wrong = (data: StrokeData, stroke: number) =>
  median(data, stroke).toReversed();

// docs/writing.md §2: every stroke is checked for order and direction.
test("strokes drawn in order complete the character", async () => {
  const { data, onCorrect, onMistake, onComplete } = await open("trace");
  await draw(median(data, 0));
  expect(onCorrect.mock.calls).toEqual([[0]]);
  expect(onComplete).not.toHaveBeenCalled();
  await draw(median(data, 1));
  expect(onCorrect.mock.calls).toEqual([[0], [1]]);
  expect(onComplete).toHaveBeenCalledOnce();
  expect(onMistake).not.toHaveBeenCalled();
});

// docs/writing.md §2: after 2 misses on a stroke it flashes, when tracing.
test("tracing: the second miss on a stroke is the hinted one", async () => {
  const { data, onMistake, onCorrect } = await open("trace");
  await draw(wrong(data, 0));
  await draw(wrong(data, 0));
  await draw(wrong(data, 0));
  expect(onMistake.mock.calls).toEqual([
    [0, false],
    [0, true],
    [0, false],
  ]);
  expect(onCorrect).not.toHaveBeenCalled();
});

// docs/writing.md §2: from memory there are no hints and no outline.
test("from memory: misses are counted and none is hinted", async () => {
  const { data, onMistake } = await open("recall");
  await draw(wrong(data, 0));
  await draw(wrong(data, 0));
  expect(onMistake.mock.calls).toEqual([
    [0, false],
    [0, false],
  ]);
});

// How many strokes show in each layer: the outline and the character.
function shown() {
  const layers = drawing()?.querySelectorAll<SVGGElement>(":scope > g > g");
  const [outline = 0, character = 0] = Array.from(layers ?? [], (layer) =>
    layer.style.display === "none" || layer.style.opacity === "0"
      ? 0
      : Array.from(layer.querySelectorAll<SVGPathElement>(":scope > path"))
          .map((path) => path.style.opacity)
          .filter((opacity) => opacity !== "0").length,
  );
  return { outline, character };
}
// Fades end, on animation frames.
const shows = (expected: ReturnType<typeof shown>) =>
  vi.waitFor(
    () => {
      expect(shown()).toEqual(expected);
    },
    { timeout: 8000 },
  );

test("tracing starts on the outline", async () => {
  await open("trace");
  await settle();
  await shows({ outline: 2, character: 0 });
});

test("from memory the box starts empty", async () => {
  await open("recall");
  await settle();
  await shows({ outline: 0, character: 0 });
});

test("a reveal shows the character and takes no more strokes", async () => {
  const { data, onCorrect, onMistake } = await open("recall");
  await settle();
  writer.reveal();
  await shows({ outline: 0, character: 2 });
  await draw(median(data, 0));
  expect(onCorrect).not.toHaveBeenCalled();
  expect(onMistake).not.toHaveBeenCalled();
});

// What Clear does to a finished character (ui/WriteChar).
test("a revealed character can be written again from the start", async () => {
  const { data, onComplete } = await open("recall");
  await settle();
  writer.reveal();
  await shows({ outline: 0, character: 2 });
  writer.restart();
  await shows({ outline: 0, character: 0 });
  await draw(median(data, 0));
  await draw(median(data, 1));
  await vi.waitFor(() => {
    expect(onComplete).toHaveBeenCalledOnce();
  });
});

test("start over begins at the first stroke again", async () => {
  const { data, onCorrect } = await open("recall");
  await draw(median(data, 0));
  writer.restart();
  await draw(median(data, 0));
  expect(onCorrect.mock.calls).toEqual([[0], [0]]);
});

test("after the stroke order is shown, the character starts again", async () => {
  const { data, onCorrect } = await open("trace");
  await draw(median(data, 0));
  // Shown whole for a moment only, which a busy computer's polling can miss:
  // every change of the drawing is looked at.
  let whole = false;
  const watch = new MutationObserver(() => {
    whole ||= shown().character === 2;
  });
  watch.observe(drawing() as SVGSVGElement, {
    attributes: true,
    childList: true,
    subtree: true,
  });
  // A stand-in for the animation's clock: each look at it is much later, so
  // that nothing waits out the real animation. The library reads this one.
  const real = performance.now.bind(performance);
  let ahead = 0;
  vi.spyOn(performance, "now").mockImplementation(
    () => real() + (ahead += 100),
  );
  writer.animate();
  await settle();
  // Nothing is checked while it is shown.
  await draw(median(data, 1));
  expect(onCorrect).toHaveBeenCalledOnce();
  // Shown whole, then emptied for the learner again.
  await vi.waitFor(
    () => {
      expect(whole).toBe(true);
    },
    { timeout: 8000 },
  );
  watch.disconnect();
  await shows({ outline: 2, character: 0 });
  await draw(median(data, 0));
  expect(onCorrect.mock.calls).toEqual([[0], [0]]);
  // The library draws the whole animation, stroke by stroke.
}, 20_000);

test("another character gets a box of its own", async () => {
  const { data, rerender, onCorrect } = await open("trace");
  expect(writer.strokes).toEqual(data.strokes);
  const next = await load("大");
  rerender(<Box char="大" mode="trace" onCorrect={onCorrect} />);
  await vi.waitFor(() => {
    expect(writer.strokes).toEqual(next.strokes);
  });
  expect(screen.getByRole("img").querySelectorAll("svg")).toHaveLength(1);
  await draw(median(next, 0));
  expect(onCorrect.mock.calls).toEqual([[0]]);
});

test("the box follows the width it is given", async () => {
  await open("trace");
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(200);
  act(() => {
    resize();
  });
  expect(drawing()?.getAttribute("width")).toBe("200");
});

// docs/code-standards.md §4 rule 5.
test("leaving removes what was added to the document", async () => {
  const added = vi.spyOn(EventTarget.prototype, "addEventListener");
  const removed = vi.spyOn(EventTarget.prototype, "removeEventListener");
  const { unmount } = await open("trace");
  const ends = added.mock.calls.filter(
    ([type], i) =>
      added.mock.contexts[i] === document &&
      ["mouseup", "touchend"].includes(type),
  );
  // Only the mouse's: the library's own were not let in.
  expect(ends.map(([type]) => type)).toEqual(["mouseup"]);
  disconnect.mockClear();
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
  for (const [type, listener] of ends)
    expect(removed).toHaveBeenCalledWith(type, listener);
  // The document's own method is back.
  expect(Object.hasOwn(document, "addEventListener")).toBe(false);
});

// The drawing that was taken away: an animation would go on changing it.
test("leaving during the stroke order stops the animation", async () => {
  const { unmount } = await open("trace");
  await settle();
  writer.animate();
  let changes = 0;
  const target = drawing();
  if (!target) throw new Error("no drawing");
  new MutationObserver((seen) => {
    changes += seen.length;
  }).observe(target, { subtree: true, attributeFilter: ["style"] });
  await vi.waitFor(() => {
    expect(changes).toBeGreaterThan(0);
  });
  unmount();
  await settle();
  changes = 0;
  await settle();
  await settle();
  expect(changes).toBe(0);
});

test("the box says what it is, is reached by Tab and holds nothing", async () => {
  await open("trace");
  const box = screen.getByRole("img", {
    name: "Trace the character. Draw with a finger, pen or mouse.",
  });
  expect(box).toHaveAttribute("tabindex", "0");
});

test("a character with no strokes says that the box could not load", async () => {
  render(<Box char="A" mode="trace" />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading…");
  // The test's handle is given in an effect, which may come after the alert
  // is on screen: it is what says the box has settled.
  await vi.waitFor(() => {
    expect(writer.state).toBe("failed");
  });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "The writing box could not load",
  );
  expect(writer.strokes).toBeUndefined();
  // There is nothing to command.
  writer.animate();
  writer.restart();
  writer.reveal();
});

// Whether a stroke has been flashed since this was called: the library's third
// layer, which shows one only while it flashes.
function flashes() {
  const layer = drawing()?.querySelectorAll(":scope > g > g")[2];
  if (!layer) throw new Error("no third layer");
  const seen = { some: false };
  new MutationObserver((changes) => {
    for (const { target } of changes)
      if (
        target instanceof SVGElement &&
        target.tagName === "path" &&
        !["", "0"].includes(target.style.opacity)
      )
        seen.some = true;
  }).observe(layer, { subtree: true, attributeFilter: ["style"] });
  return seen;
}

// docs/writing.md §2: a hint flashes when tracing, never from memory.
test.each([
  ["trace", true],
  ["recall", false],
] as const)("%s: a stroke flashes after two misses: %s", async (mode, does) => {
  const { data } = await open(mode);
  await settle();
  const flashed = flashes();
  await draw(wrong(data, 0));
  expect(flashed.some).toBe(false);
  await draw(wrong(data, 0));
  // A flash is waited for. That none comes takes a while to see.
  await act(() =>
    does
      ? vi.waitFor(() => {
          expect(flashed.some).toBe(true);
        })
      : new Promise((done) => setTimeout(done, 300)),
  );
  expect(flashed.some).toBe(does);
});

test("a reveal during the stroke order leaves the character shown", async () => {
  const { data, onCorrect, onMistake } = await open("trace");
  await settle();
  writer.animate();
  writer.reveal();
  await shows({ outline: 2, character: 2 });
  await draw(median(data, 0));
  expect(onCorrect).not.toHaveBeenCalled();
  expect(onMistake).not.toHaveBeenCalled();
});

// A finger on the glass, by its number, at a point of the character.
function finger(
  type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
  identifier: number,
  [clientX = 0, clientY = 0]: number[],
) {
  const target = drawing();
  if (!target) throw new Error("no drawing");
  const touch = { identifier, target, clientX, clientY };
  fireEvent[type](target, { changedTouches: [touch] });
}
const points = (data: StrokeData, stroke: number) =>
  median(data, stroke).map(([x = 0, y = 0]) => [
    x * at.scale + at.x,
    SIZE - at.y - y * at.scale,
  ]);
// A finger on the glass outside the box.
function elsewhere(type: "touchStart" | "touchEnd", identifier: number) {
  const touch = { identifier, target: document.body };
  fireEvent[type](document.body, { changedTouches: [touch] });
}
// One finger down, along the points and up.
function along([first = [], ...rest]: number[][]) {
  finger("touchStart", 1, first);
  for (const point of rest) finger("touchMove", 1, point);
  finger("touchEnd", 1, rest.at(-1) ?? first);
}
const OUTSIDE = [20, 600];

async function touched(mode: WriterMode = "trace") {
  const opened = await open(mode, "十");
  await settle();
  return opened;
}

// It reads whichever finger is first on the glass, so it hears none of them.
test("Hanzi Writer is kept from the touch events", async () => {
  await touched();
  const heard = vi.fn();
  const types = ["touchstart", "touchmove", "touchend", "touchcancel"];
  for (const type of types) drawing()?.addEventListener(type, heard);
  finger("touchStart", 1, [10, 10]);
  finger("touchMove", 1, [20, 20]);
  finger("touchEnd", 1, [20, 20]);
  finger("touchCancel", 1, [20, 20]);
  expect(heard).not.toHaveBeenCalled();
});

test.each([
  ["alone", false],
  // A thumb that holds the phone.
  ["while another is already down outside", true],
])("one finger draws a stroke: %s", async (_, thumb) => {
  const { data, onCorrect, onMistake } = await touched();
  if (thumb) elsewhere("touchStart", 7);
  along(points(data, 0));
  await settle();
  expect(onCorrect.mock.calls).toEqual([[0]]);
  expect(onMistake).not.toHaveBeenCalled();
});

test.each([
  ["outside", OUTSIDE],
  ["in the box", [10, 10]],
])("a second finger %s mid-stroke is not heeded", async (_, where) => {
  const { data, onCorrect, onMistake } = await touched();
  const [first = [], ...rest] = points(data, 0);
  finger("touchStart", 1, first);
  const half = Math.ceil(rest.length / 2);
  for (const point of rest.slice(0, half)) finger("touchMove", 1, point);
  if (where === OUTSIDE) {
    elsewhere("touchStart", 2);
    elsewhere("touchEnd", 2);
  } else {
    finger("touchStart", 2, where);
    finger("touchMove", 2, [200, 200]);
    finger("touchEnd", 2, where);
  }
  await settle();
  // The stroke is still open: nothing has been judged.
  expect(onCorrect).not.toHaveBeenCalled();
  expect(onMistake).not.toHaveBeenCalled();
  for (const point of rest.slice(half)) finger("touchMove", 1, point);
  finger("touchEnd", 1, rest.at(-1) ?? first);
  await settle();
  expect(onCorrect.mock.calls).toEqual([[0]]);
  expect(onMistake).not.toHaveBeenCalled();
});

test("a touch taken away is not counted and loses no progress", async () => {
  const { data, onCorrect, onMistake, onComplete } = await touched();
  along(points(data, 0));
  await settle();
  const [first = [], second = []] = points(data, 1);
  finger("touchStart", 1, first);
  finger("touchMove", 1, second);
  finger("touchCancel", 1, second);
  await settle();
  along(points(data, 1));
  await settle();
  expect(onMistake).not.toHaveBeenCalled();
  expect(onCorrect.mock.calls).toEqual([[0], [1]]);
  expect(onComplete).toHaveBeenCalledOnce();
});

// The page is not scrolled, nor given mouse events of the browser's own.
test("a touch in the box is kept from the page", async () => {
  await touched();
  const target = drawing();
  if (!target) throw new Error("no drawing");
  const touch = { identifier: 1, target, clientX: 50, clientY: 50 };
  expect(fireEvent.touchStart(target, { changedTouches: [touch] })).toBe(false);
  expect(fireEvent.touchMove(target, { changedTouches: [touch] })).toBe(false);
});

// The counts a screen keeps set the rating.
test("the latest of the screen's callbacks are the ones told", async () => {
  const { data, rerender, onCorrect } = await open("trace");
  const next = vi.fn();
  rerender(<Box char="人" mode="trace" onCorrect={next} />);
  await draw(median(data, 0));
  expect(next).toHaveBeenCalledOnce();
  expect(onCorrect).not.toHaveBeenCalled();
});

test("another character is loading until its own strokes are here", async () => {
  const { rerender } = await open("trace");
  rerender(<Box char="大" mode="trace" />);
  expect(writer.state).toBe("loading");
  expect(writer.strokes).toBeUndefined();
});

test("the box's own width is watched", async () => {
  await open("trace");
  expect(observe).toHaveBeenLastCalledWith(screen.getByRole("img"));
});

test("a keyboard's user is told how to leave, a screen reader only once", async () => {
  await open("trace");
  expect(screen.getByText(/Press Tab to move on/)).toHaveAttribute(
    "aria-hidden",
    "true",
  );
});

// docs/writing.md §4: the pink outline; red strokes, the learner's ink dark and
// the flash green.
test("each layer has its colour", async () => {
  const { data } = await open("trace", "十");
  await settle();
  const strokes = (selector: string) =>
    new Set(
      Array.from(drawing()?.querySelectorAll(selector) ?? [], (path) =>
        path.getAttribute("stroke"),
      ),
    );
  expect(strokes(":scope > g > g:nth-of-type(1) > path")).toEqual(
    new Set(["rgba(244,195,192,1)"]),
  );
  expect(strokes(":scope > g > g:nth-of-type(2) > path")).toEqual(
    new Set(["rgba(181,51,58,1)"]),
  );
  expect(strokes(":scope > g > g:nth-of-type(3) > path")).toEqual(
    new Set(["rgba(47,163,107,1)"]),
  );
  const [first = [], second = []] = points(data, 0);
  finger("touchStart", 1, first);
  finger("touchMove", 1, second);
  await settle();
  expect(strokes(":scope > g > path")).toEqual(new Set(["rgba(42,38,64,1)"]));
});

// The box that stays when its character changes follows fingers once only.
test("after another character, a finger draws that one alone", async () => {
  const { rerender } = await touched();
  const onCorrect = vi.fn();
  const onMistake = vi.fn();
  rerender(
    <Box char="人" mode="trace" onCorrect={onCorrect} onMistake={onMistake} />,
  );
  const next = await load("人");
  await vi.waitFor(() => {
    expect(writer.strokes).toEqual(next.strokes);
  });
  await settle();
  along(points(next, 0));
  await settle();
  expect(onCorrect.mock.calls).toEqual([[0]]);
  expect(onMistake).not.toHaveBeenCalled();
});
