// Writes dist/sw.js: the worker, with the list of the build's files, a version
// that changes whenever one of them does, one that changes with the clips and one
// with the pictures.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { Plugin } from "vite";
import {
  CLIP_LIMIT_MS,
  CLIP_TYPE,
  CONTENT_MAX_LEVEL,
  GIVE_UP_MESSAGE,
  IMAGE_TYPE,
  STARTED_MESSAGE,
  TAKE_OVER_WITHIN_MS,
  UPDATE_MESSAGE,
} from "../src/lib/config.ts";

// The clips and pictures are too many to store unasked (the worker keeps each
// from its first use), and the words above level 3 are only for the next-level
// preview, and the SDK of a talk, which needs a connection anyway
// (docs/contracts/app.md, Offline start). The large icons are for the system,
// which takes its own copy on installing (docs/account.md §2.2).
const LATER = [1, 2, 3, 4, 5, 6, 7].filter(
  (level) => level > CONTENT_MAX_LEVEL,
);
const NOT_STORED = new RegExp(
  `^(sw\\.js$|_headers$|robots\\.txt$|audio/|images/|icons/(icon|maskable)-512\\.png$|assets/elevenLabsSdk-|assets/hsk(${LATER.join("|")})-)|(^|/)404\\.html$`,
);

const versionOf = (outDir: string, paths: string[], seed = "") => {
  const hash = createHash("sha256").update(seed);
  for (const path of paths)
    hash.update(path).update(readFileSync(join(outDir, path)));
  return hash.digest("hex").slice(0, 16);
};

// The Vite plugin. It writes after every other file is written, and not after a
// build that failed: its missing files would hide why.
export function serviceWorker(): Plugin {
  let outDir = "";
  let written = false;
  return {
    name: "service-worker",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      written = true;
    },
    closeBundle() {
      if (written) writeServiceWorker(outDir);
    },
  };
}

export function writeServiceWorker(outDir: string): void {
  const all = readdirSync(outDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(outDir, join(entry.parentPath, entry.name)))
    .map((path) => path.replaceAll("\\", "/"))
    .sort();
  const files = all.filter((path) => !NOT_STORED.test(path));
  const clips = all.filter((path) => path.startsWith("audio/"));
  const images = all.filter((path) => path.startsWith("images/"));
  // range.js goes first, as plain functions: a worker's script has no exports.
  const worker = ["./range.js", "./worker.js"]
    .map((name) => readFileSync(new URL(name, import.meta.url), "utf8"))
    .join("")
    .replaceAll(/^export /gm, "");
  const page = readFileSync(join(outDir, "index.html"), "utf8");
  const entry = /<script type="module"[^>]* src="([^"]+)"/.exec(page)?.[1];
  if (!entry) throw new Error("index.html names no entry script");
  // The page is stored under the app's address: some hosts redirect index.html.
  const urls = files.map((path) =>
    path === "index.html" ? "/" : `/${encodeURI(path)}`,
  );
  writeFileSync(
    join(outDir, "sw.js"),
    `const VERSION = "${versionOf(outDir, files, worker)}";\n` +
      `const CLIPS = "${versionOf(outDir, clips)}";\n` +
      `const IMAGES = "${versionOf(outDir, images)}";\n` +
      `const ENTRY = ${JSON.stringify(entry)};\n` +
      `const FILES = ${JSON.stringify(urls)};\n` +
      `const CLIP_LIMIT_MS = ${String(CLIP_LIMIT_MS)};\n` +
      `const CLIP_TYPE = ${String(CLIP_TYPE)};\n` +
      `const IMAGE_TYPE = ${String(IMAGE_TYPE)};\n` +
      `const UPDATE_MESSAGE = ${JSON.stringify(UPDATE_MESSAGE)};\n` +
      `const GIVE_UP_MESSAGE = ${JSON.stringify(GIVE_UP_MESSAGE)};\n` +
      `const STARTED_MESSAGE = ${JSON.stringify(STARTED_MESSAGE)};\n` +
      `const TAKE_OVER_WITHIN_MS = ${String(TAKE_OVER_WITHIN_MS)};\n${worker}`,
  );
}
