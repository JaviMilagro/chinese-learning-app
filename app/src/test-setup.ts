import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(cleanup);
// A test waits for a state, not for a time: a busy computer is only slower.
configure({ asyncUtilTimeout: 4000 });
// vi.waitFor has no setting for it and gives up after 1 s. expect.poll's is in
// vite.config.ts.
const waitFor = vi.waitFor;
vi.waitFor = (callback, options) =>
  waitFor(
    callback,
    typeof options === "number" ? options : { timeout: 4000, ...options },
  );

// jsdom lacks it, where a browser says null until a file breaks.
if (typeof HTMLMediaElement !== "undefined")
  Object.defineProperty(HTMLMediaElement.prototype, "error", {
    configurable: true,
    get: () => null,
  });
