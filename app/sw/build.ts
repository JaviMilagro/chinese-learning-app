// Writes dist/sw.js: the worker, with the list of the build's files, a version
// that changes whenever one of them does, and one that changes with the clips.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { CONTENT_MAX_LEVEL } from "../src/lib/config.ts";

// The clips are too many to store unasked (the worker keeps each from its first
// use), and the words above level 3 are only
// for the next-level preview, as are the strokes that Writing will add
// (docs/contracts/app.md, Offline start). The last list, 7, is named 7-9.
const LATER = [1, 2, 3, 4, 5, 6, 7]
  .filter((level) => level > CONTENT_MAX_LEVEL)
  .map((level) => (level === 7 ? "7-9" : String(level)));
const NOT_STORED = new RegExp(
  `^(sw\\.js$|audio/|strokes/|assets/hsk(${LATER.join("|")})-)`,
);

const versionOf = (outDir: string, paths: string[], seed = "") => {
  const hash = createHash("sha256").update(seed);
  for (const path of paths)
    hash.update(path).update(readFileSync(join(outDir, path)));
  return hash.digest("hex").slice(0, 16);
};

export function writeServiceWorker(outDir: string): void {
  const all = readdirSync(outDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(outDir, join(entry.parentPath, entry.name)))
    .map((path) => path.replaceAll("\\", "/"))
    .sort();
  const files = all.filter((path) => !NOT_STORED.test(path));
  const clips = all.filter((path) => path.startsWith("audio/"));
  const worker = readFileSync(new URL("./worker.js", import.meta.url), "utf8");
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
      `const ENTRY = ${JSON.stringify(entry)};\n` +
      `const FILES = ${JSON.stringify(urls)};\n${worker}`,
  );
}
