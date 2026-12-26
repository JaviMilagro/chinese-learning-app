import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);
// A test waits for a state, not for a time: a busy computer is only slower.
configure({ asyncUtilTimeout: 4000 });

// jsdom lacks it, where a browser says null until a file breaks.
if (typeof HTMLMediaElement !== "undefined")
  Object.defineProperty(HTMLMediaElement.prototype, "error", {
    configurable: true,
    get: () => null,
  });
