// @vitest-environment node
// docs/contracts/app.md, Offline start: what the build tells the worker to store.

import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import { CLIP_LIMIT_MS } from "../src/lib/config";
import { serviceWorker, writeServiceWorker } from "./build";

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
  expect(written).toContain(`const CLIP_LIMIT_MS = ${String(CLIP_LIMIT_MS)};`);
  expect(JSON.parse(/const FILES = (.*);/.exec(written)?.[1] ?? "")).toEqual([
    "/assets/hsk1-a.js",
    "/assets/hsk3-a.js",
    "/assets/index-a.js",
    "/",
  ]);
});

test("the clip store's name follows the clips, not the app", () => {
  const out = mkdtempSync(join(tmpdir(), "sw-"));
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), text);
  };
  const names = () => {
    writeServiceWorker(out);
    const written = readFileSync(join(out, "sw.js"), "utf8");
    return ["VERSION", "CLIPS"].map(
      (name) => new RegExp(`const ${name} = "(\\w+)"`).exec(written)?.[1],
    );
  };
  write("index.html", '<script type="module" src="/assets/index-a.js">');
  write("assets/index-a.js", "one");
  write("audio/r11/a.mp4", "sound");
  const [version, clips] = names();
  write("assets/index-a.js", "two");
  const [newer, kept] = names();
  expect([newer === version, kept]).toEqual([false, clips]);
  write("audio/r11/a.mp4", "other sound");
  expect(names()[1]).not.toBe(clips);
  rmSync(out, { recursive: true });
});

test("nothing is written after a build that failed", () => {
  const plugin = serviceWorker() as unknown as {
    configResolved: (config: object) => void;
    writeBundle: () => void;
    closeBundle: () => void;
  };
  plugin.configResolved({ root: tmpdir(), build: { outDir: "no-such-build" } });
  expect(() => {
    plugin.closeBundle();
  }).not.toThrow();
  // After one that wrote its files it does its work, and misses them here.
  plugin.writeBundle();
  expect(() => {
    plugin.closeBundle();
  }).toThrow("no-such-build");
});
