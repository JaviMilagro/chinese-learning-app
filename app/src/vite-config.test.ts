// @vitest-environment node
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import config from "../vite.config";

// As they are, unless a test says otherwise.
vi.mock("node:fs", async (original) => {
  const fs = await original<typeof import("node:fs")>();
  return {
    ...fs,
    cpSync: vi.fn(fs.cpSync),
    existsSync: vi.fn(fs.existsSync),
  };
});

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

// The notices of a build whose code holds these modules.
const notices = (...moduleIds: string[]) => {
  const { plugins } = build("")() as {
    plugins: { name?: string; generateBundle?: unknown }[];
  };
  const found = plugins.find((plugin) => plugin.name === "licence-notices");
  const emitted: { fileName: string; source: string }[] = [];
  (
    found?.generateBundle as (
      this: unknown,
      options: object,
      bundle: object,
    ) => void
  ).call(
    { emitFile: (file: (typeof emitted)[number]) => emitted.push(file) },
    {},
    { "index.js": { type: "chunk", moduleIds } },
  );
  expect(emitted.map((file) => file.fileName)).toEqual([
    "licenses/packages.txt",
  ]);
  return (emitted[0]?.source ?? "").split(`\n\n${"-".repeat(72)}\n\n`);
};
const moduleOf = (path: string) =>
  `${resolve("node_modules").replaceAll("\\", "/")}/${path}`;

// The fonts are under OFL 1.1: its text goes with them (docs/code-standards.md
// §4 rule 8 names each dependency's licence).
test("the build carries the licence of every font it serves", () => {
  const fonts = notices().filter((n) => n.startsWith("@fontsource"));
  expect(fonts).toHaveLength(4);
  for (const notice of fonts)
    expect(notice).toContain("SIL OPEN FONT LICENSE Version 1.1");
});

// MIT and the like: the notice goes with every copy.
test("the build carries the licence of every package in its code", () => {
  const all = notices(
    moduleOf("hanzi-writer/dist/index.esm.js"),
    moduleOf("react/cjs/react.production.js"),
    moduleOf("@supabase/auth-js/dist/index.js"),
    "\0virtual:strokes",
    resolve("src/main.tsx").replaceAll("\\", "/"),
  );
  const of = (name: string) => all.find((n) => n.startsWith(`${name} `));
  for (const name of ["hanzi-writer", "react", "@supabase/auth-js"])
    expect(of(name)).toContain("Permission is hereby granted");
  expect(of("hanzi-writer")).toContain("David Chanin");
  // The build tools' own helpers, without what the tools are made of.
  expect(of("vite")).toContain("VoidZero");
  expect(of("vite")).not.toContain("Licenses of bundled dependencies");
  expect(of("rolldown")).toContain("VoidZero");
  // Four fonts, three packages in the code and the two tools.
  expect(all).toHaveLength(9);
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

type Served = {
  name?: string;
  configResolved?: (config: object) => void;
  writeBundle?: () => void;
  configureServer?: (server: object) => void;
};
const served = (folder: string) =>
  (build("")() as { plugins: Served[] }).plugins.find(
    (plugin) => plugin.name === `${folder}-files`,
  );

// No picture is made yet, so the copy is watched and not made.
test("the build copies the pictures, and only .webp, to images/", () => {
  const found = served("images");
  found?.configResolved?.({ root: "root", build: { outDir: "dist" } });
  vi.mocked(existsSync).mockReturnValueOnce(true);
  vi.mocked(cpSync).mockImplementationOnce(() => undefined);
  found?.writeBundle?.();
  const [from, to, options] = vi.mocked(cpSync).mock.lastCall ?? [];
  expect(from).toBe(resolve("../assets/images"));
  expect(to).toBe(resolve("root/dist/images"));
  const taken = (file: string) => options?.filter?.(file, "");
  // A folder is gone into; any other file is left.
  expect(["a.webp", "package.json", "src"].map(taken)).toEqual([
    true,
    false,
    true,
  ]);
});

test.each(["audio", "images"])(
  "the development server reads only /%s/ from assets",
  (folder) => {
    let rewrite: (request: { url: string }) => void = (request) => {
      expect.fail(request.url);
    };
    served(folder)?.configureServer?.({
      middlewares: {
        use: (
          handler: (r: { url: string }, s: null, next: () => void) => void,
        ) => {
          rewrite = (request) => {
            handler(request, null, () => undefined);
          };
        },
      },
    });
    const asked = (url: string) => {
      const request = { url };
      rewrite(request);
      return request.url;
    };
    expect(asked(`/${folder}/a/b`)).toMatch(
      new RegExp(`^/@fs/.*/assets/${folder}/a/b$`),
    );
    // A source file in a folder of that name, and a picture or clip that a
    // screen imports from assets/.
    for (const other of [
      `/src/zz/${folder}/a.ts`,
      `/@fs/C:/repo/assets/${folder}/a.webp`,
    ])
      expect(asked(other)).toBe(other);
  },
);
