// Writes dist/sw.js: the worker, with the list of the build's files and a
// version that changes whenever one of them does.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

// The clips are too many to store unasked, and the words above level 3 are only
// for the next-level preview (docs/contracts/app.md, Offline start).
const NOT_STORED = /^(sw\.js$|audio\/|assets\/hsk(4|5|6|7-9)-)/;

export function writeServiceWorker(outDir: string): void {
  const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(outDir, join(entry.parentPath, entry.name)))
    .map((path) => path.replaceAll("\\", "/"))
    .filter((path) => !NOT_STORED.test(path))
    .sort();
  const worker = readFileSync(new URL("./worker.js", import.meta.url), "utf8");
  const hash = createHash("sha256").update(worker);
  for (const path of files)
    hash.update(path).update(readFileSync(join(outDir, path)));
  // The page is stored under the app's address: some hosts redirect index.html.
  const urls = files.map((path) =>
    path === "index.html" ? "/" : `/${encodeURI(path)}`,
  );
  writeFileSync(
    join(outDir, "sw.js"),
    `const VERSION = "${hash.digest("hex").slice(0, 16)}";\n` +
      `const FILES = ${JSON.stringify(urls)};\n${worker}`,
  );
}
