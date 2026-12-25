// @vitest-environment node
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import config from "../vite.config";

afterEach(() => {
  vi.unstubAllEnvs();
});

const jwt = (role: string) =>
  `x.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.y`;
const build = (key: string) => {
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", key);
  return () =>
    (config as (env: { mode: string; command: string }) => unknown)({
      mode: "production",
      command: "build",
    });
};

// The fonts are under OFL 1.1: its text goes with them (docs/code-standards.md
// §4 rule 8 names each dependency's licence).
test("the build carries the licence of every font it serves", () => {
  const { plugins } = build("")() as {
    plugins: { name?: string; generateBundle?: unknown }[];
  };
  const found = plugins.find((plugin) => plugin.name === "font-licences");
  const emitted: { fileName: string; source: string }[] = [];
  (found?.generateBundle as (this: unknown) => void).call({
    emitFile: (file: (typeof emitted)[number]) => emitted.push(file),
  });
  expect(emitted).toHaveLength(4);
  for (const { source } of emitted)
    expect(source).toContain("SIL OPEN FONT LICENSE Version 1.1");
});

// docs/architecture.md: no secret is ever in the app.
test.each([
  "sb_secret_FAKE",
  jwt("service_role"),
  jwt("authenticated"),
  "x.not-json.y",
])("the build and the server stop for %j", (key) => {
  expect(build(key)).toThrow("is a secret key");
  expect(build(key)).not.toThrow(key);
});

test.each(["", "sb_publishable_FAKE", jwt("anon")])("%j is allowed", (key) => {
  expect(build(key)).not.toThrow();
});

// The files of a folder and its folders, by their paths inside it.
const filesIn = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    .sort();

// docs/contracts/content.md, Serving: every recorded clip goes with the build.
test("the build copies the clips, and nothing else, to audio/", () => {
  const { plugins } = build("")() as {
    plugins: {
      name?: string;
      configResolved?: (config: object) => void;
      writeBundle?: () => void;
    }[];
  };
  const found = plugins.find((plugin) => plugin.name === "audio-files");
  const outDir = mkdtempSync(join(tmpdir(), "build-"));
  try {
    found?.configResolved?.({ root: outDir, build: { outDir: "dist" } });
    found?.writeBundle?.();
    // Every clip there is, in every folder.
    const all = filesIn("../assets/audio").filter((f) => f.endsWith(".mp4"));
    expect(all.length).toBeGreaterThan(2000);
    expect(filesIn(join(outDir, "dist/audio"))).toEqual(all);
  } finally {
    rmSync(outDir, { recursive: true });
  }
  // It copies every clip: slow on a busy computer.
}, 60_000);
