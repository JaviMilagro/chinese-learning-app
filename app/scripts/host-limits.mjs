// Fails a build that comes close to what Cloudflare Pages takes on the free plan:
// 20,000 files, each of 25 MiB at most (docs/publishing.md).

import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Short of the host's own limits, so that there is time to act.
export const MOST_FILES = 18_000;
export const LARGEST_BYTES = 20 * 1024 * 1024;

export function overLimits(folder) {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
  const problems = files
    .filter((file) => statSync(file).size > LARGEST_BYTES)
    .map((file) => `${file} is over ${LARGEST_BYTES} bytes`);
  if (files.length > MOST_FILES)
    problems.push(`${files.length} files, over ${MOST_FILES}`);
  return { count: files.length, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { count, problems } = overLimits(resolve("dist"));
  for (const problem of problems) console.error(problem);
  console.log(`${count} files in dist/`);
  if (problems.length > 0) process.exitCode = 1;
}
