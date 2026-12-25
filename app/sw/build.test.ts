// @vitest-environment node
// docs/contracts/app.md, Offline start: what the build tells the worker to store.

import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import { writeServiceWorker } from "./build";

test("the list holds the app, without clips, strokes and later levels", () => {
  const out = mkdtempSync(join(tmpdir(), "sw-"));
  const files = {
    "index.html": '<script type="module" src="/assets/index-a.js"></script>',
    "sw.js": "the one before",
    "assets/index-a.js": "",
    "assets/hsk1-a.js": "",
    "assets/hsk3-a.js": "",
    "assets/hsk4-a.js": "",
    "assets/hsk7-9-a.js": "",
    "audio/r11/a.mp4": "",
    "strokes/汉.json": "",
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), text);
  }
  writeServiceWorker(out);
  const written = readFileSync(join(out, "sw.js"), "utf8");
  rmSync(out, { recursive: true });
  expect(written).toMatch(/const CLIPS = "[0-9a-f]{16}";/);
  expect(written).toContain('const ENTRY = "/assets/index-a.js";');
  expect(JSON.parse(/const FILES = (.*);/.exec(written)?.[1] ?? "")).toEqual([
    "/assets/hsk1-a.js",
    "/assets/hsk3-a.js",
    "/assets/index-a.js",
    "/",
  ]);
});
