// @vitest-environment node
// docs/contracts/app.md, Offline start: what the build tells the worker to store.

import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import { CLIP_LIMIT_MS } from "../src/lib/config";
import { serviceWorker, writeServiceWorker } from "./build";

test("the list holds the app and its strokes, without clips, pictures, later levels and the SDK of a talk", () => {
  const out = mkdtempSync(join(tmpdir(), "sw-"));
  const files = {
    "index.html": '<script type="module" src="/assets/index-a.js"></script>',
    "sw.js": "the one before",
    "assets/index-a.js": "",
    "assets/hsk1-a.js": "",
    "assets/hsk3-a.js": "",
    "assets/hsk4-a.js": "",
    "assets/elevenLabsSdk-a.js": "",
    "assets/hsk7-9-a.js": "",
    "audio/r11/a.mp4": "",
    "images/a.webp": "",
    "assets/strokes-a.js": "",
    // The home screen's files (public/) are stored with the app, but for the
    // two large icons.
    "manifest.webmanifest": "",
    "icons/icon-192.png": "",
    "icons/icon-512.png": "",
    "icons/maskable-512.png": "",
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
    "/assets/strokes-a.js",
    "/icons/icon-192.png",
    "/",
    "/manifest.webmanifest",
  ]);
});

test("the stores of clips and pictures are named after them, not the app", () => {
  const out = mkdtempSync(join(tmpdir(), "sw-"));
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), text);
  };
  const names = () => {
    writeServiceWorker(out);
    const written = readFileSync(join(out, "sw.js"), "utf8");
    return ["VERSION", "CLIPS", "IMAGES"].map(
      (name) => new RegExp(`const ${name} = "(\\w+)"`).exec(written)?.[1],
    );
  };
  write("index.html", '<script type="module" src="/assets/index-a.js">');
  write("assets/index-a.js", "one");
  write("audio/r11/a.mp4", "sound");
  write("images/a.webp", "picture");
  const [version, clips, images] = names();
  write("assets/index-a.js", "two");
  const [newer, ...kept] = names();
  expect([newer === version, ...kept]).toEqual([false, clips, images]);
  // Each store goes by its own files alone.
  write("images/a.webp", "other picture");
  const [, sameClips, newImages] = names();
  expect([sameClips === clips, newImages === images]).toEqual([true, false]);
  write("audio/r11/a.mp4", "other sound");
  const [, newClips, sameImages] = names();
  expect([newClips === clips, sameImages === newImages]).toEqual([false, true]);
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
