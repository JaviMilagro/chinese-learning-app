// The writing of a character that may be done again, as in a mock
// (docs/test-me.md §6). The quiz's use of it is features/testme/WriteChar.test.

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { WriterEvents } from "./useHanziWriter";
import { WriteChar } from "./WriteChar";

// A stand-in that draws on command; HanziWriterBox.test.tsx draws for real.
const box = vi.hoisted(() => {
  const events: WriterEvents = {};
  return { events, restart: vi.fn(), reveal: vi.fn() };
});
// Whether the stand-in's strokes came.
const strokes = vi.hoisted(() => ({ lost: false }));
vi.mock("./useHanziWriter", () => ({
  useHanziWriter: (_char: string, events: WriterEvents) => {
    box.events = events;
    return {
      target: () => undefined,
      state: strokes.lost ? "failed" : "ready",
      restart: box.restart,
      reveal: box.reveal,
    };
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  strokes.lost = false;
});

const clear = () => screen.getByRole("button", { name: "Clear" });

test("Clear is reported, and nothing is answered by it", () => {
  const onAnswer = vi.fn();
  const onClear = vi.fn();
  render(<WriteChar target="安" onAnswer={onAnswer} onClear={onClear} />);
  fireEvent.click(clear());
  expect(box.restart).toHaveBeenCalledOnce();
  expect(onClear).toHaveBeenCalledOnce();
  expect(onAnswer).not.toHaveBeenCalled();
});

test("nothing is said of wrong strokes unless asked for", () => {
  const onAnswer = vi.fn();
  const onClear = vi.fn();
  render(<WriteChar target="安" onAnswer={onAnswer} onClear={onClear} />);
  for (let i = 0; i < 3; i++)
    act(() => {
      box.events.onMistake?.(0, false);
    });
  expect(screen.queryByRole("status")).toBeNull();
  expect(document.body).not.toHaveTextContent("Wrong strokes");
  // They count all the same.
  act(() => {
    box.events.onComplete?.();
  });
  expect(onAnswer).toHaveBeenCalledWith("");
  expect(onClear).not.toHaveBeenCalled();
});

test("a finished one stands there over Clear, and can be drawn again", () => {
  const onClear = vi.fn();
  const view = (finished: boolean) => (
    <WriteChar
      target="安"
      finished={finished}
      onAnswer={vi.fn()}
      onClear={onClear}
    />
  );
  const { rerender } = render(view(true));
  expect(box.reveal).toHaveBeenCalledOnce();
  expect(document.body.textContent).not.toMatch(/right|correct|wrong/i);
  fireEvent.click(clear());
  expect(onClear).toHaveBeenCalledOnce();
  // The owner of the answer drops it: the box stays cleared.
  rerender(view(false));
  expect(box.reveal).toHaveBeenCalledOnce();
});

test("a box that cannot load is reported, and only that one", () => {
  const onFail = vi.fn();
  const view = () => (
    <WriteChar target="安" onAnswer={vi.fn()} onFail={onFail} />
  );
  const { rerender } = render(view());
  expect(onFail).not.toHaveBeenCalled();
  strokes.lost = true;
  rerender(view());
  rerender(view());
  expect(onFail).toHaveBeenCalledOnce();
});
