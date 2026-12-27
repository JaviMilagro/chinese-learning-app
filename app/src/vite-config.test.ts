// @vitest-environment node
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { describe, afterEach, expect, test, vi } from "vitest";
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

// The page of notices of a build whose code holds these modules.
const page = (...moduleIds: string[]) => {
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
    "licenses/packages.html",
  ]);
  return emitted[0]?.source ?? "";
};
// Its packages: each one's name, version and licence, then its texts.
const notices = (...moduleIds: string[]) =>
  Array.from(
    page(...moduleIds).matchAll(/<h2>(.*)<\/h2>\n<pre>([\s\S]*?)<\/pre>/g),
    ([, heading = "", text = ""]) => `${heading}\n${text}`,
  );
const moduleOf = (path: string) =>
  `${resolve("node_modules").replaceAll("\\", "/")}/${path}`;

// Runs with modules of made-up packages, each installed where its key says.
const withPackages = (
  packages: Record<string, Record<string, string>>,
  run: (moduleIds: string[]) => void,
) => {
  const root = mkdtempSync(join(tmpdir(), "packages-"));
  try {
    const moduleIds = Object.entries(packages).map(([path, files]) => {
      const folder = join(root, path);
      mkdirSync(folder, { recursive: true });
      for (const [file, text] of Object.entries(files))
        writeFileSync(join(folder, file), text);
      return `${folder.replaceAll("\\", "/")}/index.js`;
    });
    run(moduleIds);
  } finally {
    rmSync(root, { recursive: true });
  }
};
const manifest = (version: string) =>
  JSON.stringify({ name: "made-up", version, license: "MIT" });

test.each([
  ["no other file", {}],
  ["a NOTICE only", { NOTICE: "A notice" }],
  ["an empty LICENSE", { LICENSE: " \n" }],
  ["a source file called license.js", { "license.js": "export default 1;" }],
])("a package with %s stops the build", (_, files: Record<string, string>) => {
  withPackages(
    {
      "node_modules/made-up": {
        "package.json": manifest("1.0.0"),
        ...files,
      },
    },
    (ids) => {
      expect(() => page(...ids)).toThrow("made-up has no licence file.");
    },
  );
});

test.each(["LICENSE", "licence.md", "COPYING.txt"])(
  "%s is a licence, and a NOTICE goes with it",
  (file) => {
    withPackages(
      {
        "node_modules/made-up": {
          "package.json": manifest("1.0.0"),
          [file]: "The licence",
          NOTICE: "A notice",
        },
      },
      (ids) => {
        expect(notices(...ids)).toContain(
          "made-up 1.0.0 (MIT)\nThe licence\n\nA notice",
        );
      },
    );
  },
);

test("each version of a package has its notice, once", () => {
  const copy = (version: string) => ({
    "package.json": manifest(version),
    LICENSE: `The text of ${version}`,
  });
  withPackages(
    {
      "node_modules/made-up": copy("1.0.0"),
      "node_modules/a/node_modules/made-up": copy("2.0.0"),
      "node_modules/b/node_modules/made-up": copy("2.0.0"),
    },
    (ids) => {
      expect(notices(...ids).filter((n) => n.startsWith("made-up "))).toEqual([
        "made-up 1.0.0 (MIT)\nThe text of 1.0.0",
        "made-up 2.0.0 (MIT)\nThe text of 2.0.0",
      ]);
    },
  );
});

test("what a package says is shown, never run", () => {
  withPackages(
    {
      "node_modules/made-up": {
        "package.json": manifest("<b>"),
        LICENSE: "</pre><script>x</script> & <a@b.test>",
      },
    },
    (ids) => {
      const html = page(...ids);
      expect(html).not.toMatch(/<script|<b>|<a@/);
      expect(html).toContain("made-up &lt;b&gt; (MIT)");
      expect(html).toContain(
        "&lt;/pre&gt;&lt;script&gt;x&lt;/script&gt; &amp; &lt;a@b.test&gt;",
      );
    },
  );
});

// Code copied into a package keeps its own licence's notice, and a font its
// copyright line, where the package's files leave them out.
test("the notices added by hand are with their packages", () => {
  const all = notices(
    moduleOf("@supabase/realtime-js/dist/module/index.js"),
    moduleOf("@supabase/storage-js/dist/index.mjs"),
    moduleOf("livekit-client/dist/livekit-client.esm.mjs"),
  );
  const of = (name: string) => all.find((n) => n.startsWith(`${name} `));
  expect(of("@supabase/realtime-js")).toContain("Will Glozer");
  expect(of("@supabase/storage-js")).toContain("Sindre Sorhus");
  expect(of("livekit-client")).toContain("adapter.js project authors");
  expect(of("@fontsource-variable/noto-sans-sc")).toContain(
    "Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'",
  );
});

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

// docs/contracts/content.md, Serving: every recorded clip goes with the build.
// Copying the thousands there are took most of a minute on a busy computer, so a
// small made-up folder is copied instead, and the build's own choice of files is
// asked about every recording and folder there really is.
test("the build copies the clips, and nothing else, to audio/", async () => {
  const { cpSync: copy } =
    await vi.importActual<typeof import("node:fs")>("node:fs");
  const recorded = filesIn("../assets/audio").filter((f) => f.endsWith(".mp4"));
  expect(recorded.length).toBeGreaterThan(2000);
  const clips = mkdtempSync(join(tmpdir(), "clips-"));
  const outDir = mkdtempSync(join(tmpdir(), "build-"));
  try {
    for (const file of ["one.mp4", "words/two.mp4", "words/notes.json"]) {
      mkdirSync(join(clips, file, ".."), { recursive: true });
      writeFileSync(join(clips, file), file);
    }
    vi.mocked(cpSync).mockImplementationOnce((from, to, options) => {
      expect(from).toBe(resolve("../assets/audio"));
      const paths = recorded.flatMap((file) => {
        const found = [resolve("../assets/audio", file)];
        for (let up = dirname(file); up !== "."; up = dirname(up))
          found.push(resolve("../assets/audio", up));
        return found;
      });
      const taken = (path: string) => options?.filter?.(path, "");
      expect([...new Set(paths)].filter((p) => !taken(p))).toHaveLength(0);
      copy(clips, to, options);
    });
    const found = served("audio");
    found?.configResolved?.({ root: outDir, build: { outDir: "dist" } });
    found?.writeBundle?.();
    expect(filesIn(join(outDir, "dist/audio"))).toEqual([
      "one.mp4",
      join("words", "two.mp4"),
    ]);
  } finally {
    rmSync(clips, { recursive: true });
    rmSync(outDir, { recursive: true });
  }
});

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

const aliasOf = (
  folder: string,
  project: string,
  name: "exams" | "speaking",
) => {
  vi.stubEnv(`${name.toUpperCase()}_DIR`, folder);
  vi.stubEnv("VITE_SUPABASE_URL", project);
  return (build("")() as { resolve: { alias: Record<string, string> } }).resolve
    .alias[`@${name}`];
};
const slashes = (path: string) => path.replaceAll("\\", "/");

describe.each(["exams", "speaking"] as const)("made-up %s", (name) => {
  test("the app's are those of data/content", () => {
    expect(aliasOf("", "https://real.supabase.co", name)).toBe(
      slashes(resolve("../data/content", name)),
    );
  });

  test("a build for the browser tests may name other ones", () => {
    expect(aliasOf("e2e/made-up", "https://supabase.test", name)).toBe(
      slashes(resolve("e2e/made-up")),
    );
  });

  test.each(["https://real.supabase.co", ""])(
    "a build for %j refuses other ones",
    (project) => {
      expect(() => aliasOf("e2e/made-up", project, name)).toThrow(
        `${name.toUpperCase()}_DIR`,
      );
    },
  );
});
