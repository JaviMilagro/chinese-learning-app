// @vitest-environment node
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { LARGEST_BYTES, MOST_FILES, overLimits } from "./host-limits.mjs";

let folder = "";
const build = () => (folder = mkdtempSync(join(tmpdir(), "dist-")));
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

// A file of that size, without writing its bytes one by one.
const file = (path, size = 0) => {
  writeFileSync(path, "");
  truncateSync(path, size);
};

test("a build under the limits passes", () => {
  build();
  mkdirSync(join(folder, "audio"));
  file(join(folder, "index.html"), 10);
  file(join(folder, "audio", "a.mp4"), LARGEST_BYTES);
  expect(overLimits(folder)).toEqual({ count: 2, problems: [] });
});

test("a file that is too large, and too many files, fail", () => {
  build();
  file(join(folder, "big.bin"), LARGEST_BYTES + 1);
  expect(overLimits(folder).problems).toHaveLength(1);
  for (let n = 0; n < MOST_FILES; n++) writeFileSync(join(folder, `${n}`), "");
  expect(overLimits(folder).problems).toHaveLength(2);
}, 120_000);
