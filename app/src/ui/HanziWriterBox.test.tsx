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

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe = vi.fn();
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
  const view = render(<Box char={char} mode={mode} {...events} />);
  await vi.waitFor(() => {
    expect(drawing()).not.toBeNull();
  });
  return { ...view, ...events, data: await load(char) };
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
  writer.animate();
  await settle();
  // Nothing is checked while it is shown.
  await draw(median(data, 1));
  expect(onCorrect).toHaveBeenCalledOnce();
  // Shown whole, then emptied for the learner again.
  await shows({ outline: 2, character: 2 });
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
  const listeners = added.mock.calls.filter(
    (_, i) => added.mock.contexts[i] === document,
  );
  const ends = listeners.filter(([type]) =>
    ["mouseup", "touchend"].includes(type),
  );
  expect(ends).toHaveLength(2);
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
  await settle();
  await settle();
  expect(changes).toBeGreaterThan(0);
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
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The writing box could not load",
  );
  expect(writer.state).toBe("failed");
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
  await act(() => new Promise((done) => setTimeout(done, 300)));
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
