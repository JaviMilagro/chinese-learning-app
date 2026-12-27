import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { STATE_LIMIT_MS } from "./test-limit";

afterEach(cleanup);
configure({ asyncUtilTimeout: STATE_LIMIT_MS });
// vi.waitFor has no setting for it and gives up after 1 s. expect.poll's is in
// vite.config.ts.
const waitFor = vi.waitFor;
vi.waitFor = (callback, options) =>
  waitFor(
    callback,
    typeof options === "number"
      ? options
      : { timeout: STATE_LIMIT_MS, ...options },
  );

// jsdom counts a frame's time from when its window was made, and performance
// is Node's, which started earlier; a browser has one clock. Hanzi Writer takes
// one from the other, so each of its fades ended that much late: seconds, when
// a test file was slow to start. It keeps the function it finds when imported.
if (typeof window !== "undefined") {
  const frame = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    frame(() => {
      callback(performance.now());
    });
}

// jsdom lacks it, where a browser says null until a file breaks.
if (typeof HTMLMediaElement !== "undefined")
  Object.defineProperty(HTMLMediaElement.prototype, "error", {
    configurable: true,
    get: () => null,
  });

// jsdom has no canvas: it answers null, as here, but reports that each time.
if (typeof HTMLCanvasElement !== "undefined")
  HTMLCanvasElement.prototype.getContext = () => null;
