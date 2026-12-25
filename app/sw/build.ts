// Writes dist/sw.js: the worker, with the list of the build's files, a version
// that changes whenever one of them does, and one that changes with the clips.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

// The clips are too many to store unasked (the worker keeps each from its first
// use), and the words above level 3 are only
// for the next-level preview (docs/contracts/app.md, Offline start).
const NOT_STORED = /^(sw\.js$|audio\/|assets\/hsk(4|5|6|7-9)-)/;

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
  // The page is stored under the app's address: some hosts redirect index.html.
  const urls = files.map((path) =>
    path === "index.html" ? "/" : `/${encodeURI(path)}`,
  );
  writeFileSync(
    join(outDir, "sw.js"),
    `const VERSION = "${versionOf(outDir, files, worker)}";\n` +
      `const CLIPS = "${versionOf(outDir, clips)}";\n` +
      `const FILES = ${JSON.stringify(urls)};\n${worker}`,
  );
}
