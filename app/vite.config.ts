import react from "@vitejs/plugin-react";
import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { loadEnv, normalizePath, type Plugin } from "vite";
import { defineConfig } from "vitest/config";
// docs/contracts/app.md, Offline start.
import { serviceWorker } from "./sw/build.ts";

// The publishable key is shipped to the browser, so a secret one must stop the
// build and the development server. The message never holds the key.
function refuseSecretKey(key: string) {
  const payload = key.split(".")[1];
  let role: unknown = "anon";
  if (payload)
    try {
      role = (
        JSON.parse(Buffer.from(payload, "base64url").toString()) as {
          role?: unknown;
        }
      ).role;
    } catch {
      role = undefined;
    }
  if (key.startsWith("sb_secret_") || role !== "anon")
    throw new Error(
      "VITE_SUPABASE_PUBLISHABLE_KEY in app/.env is a secret key. " +
        "Use the publishable (anon) key.",
    );
}

// Every font package the app depends on.
const FONTS = Object.keys(
  (
    JSON.parse(
      readFileSync(new URL("./package.json", import.meta.url), "utf8"),
    ) as { dependencies: Record<string, string> }
  ).dependencies,
).filter((name) => name.startsWith("@fontsource"));

// Shipped without being a module of the code: a font with only its files
// linked, and the build tools' own helpers.
const ALSO_SHIPPED = [...FONTS, "vite", "rolldown"];

const noticeOf = (folder: string) => {
  const { name, version, license } = JSON.parse(
    readFileSync(join(folder, "package.json"), "utf8"),
  ) as { name: string; version: string; license: string };
  const texts = readdirSync(folder)
    .filter((file) => /^(licen[cs]e|copying|notice)/i.test(file))
    .sort()
    .map((file) => {
      const text = readFileSync(join(folder, file), "utf8");
      // Vite's goes on with what its own tool is made of, which is not shipped.
      return text.split("\n# Licenses of bundled dependencies")[0]?.trim();
    });
  if (!texts.length) throw new Error(`${name} has no licence file.`);
  return [`${name} ${version} (${license})`, ...texts].join("\n\n");
};

// The licences of the bundled packages ask for their notices with every copy.
// Which packages those are is read from the build itself.
const licenceNotices = (): Plugin => ({
  name: "licence-notices",
  generateBundle(_options, bundle) {
    const folders = new Map(
      ALSO_SHIPPED.map((name) => [
        name,
        resolve(import.meta.dirname, "node_modules", name),
      ]),
    );
    for (const file of Object.values(bundle))
      for (const id of file.type === "chunk" ? file.moduleIds : []) {
        const [, folder, name] =
          /^(.*\/node_modules\/((?:@[^/]+\/)?[^/]+))\//.exec(id) ?? [];
        if (folder && name) folders.set(name, folder);
      }
    this.emitFile({
      type: "asset",
      fileName: "licenses/packages.txt",
      source: [...folders.keys()]
        .sort()
        .map((name) => noticeOf(folders.get(name) ?? ""))
        .join(`\n\n${"-".repeat(72)}\n\n`),
    });
  },
});

// docs/contracts/content.md, Serving: the clips of assets/audio/ and the
// pictures of assets/images/ are served by the app's own host, under /audio/ and
// /images/. The build copies them; the development server reads them where they
// are.
const assetsOf = (folder: string) =>
  resolve(import.meta.dirname, "../assets", folder);
const servedFiles = (folder: string, extension: string): Plugin => {
  const source = assetsOf(folder);
  let outDir = "";
  return {
    name: `${folder}-files`,
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      // Vite's own file serving answers Range requests, which Safari needs.
      const files = `/@fs/${encodeURI(normalizePath(source).replace(/^\//, ""))}/`;
      server.middlewares.use((request, _response, next) => {
        const { url } = request;
        if (url?.startsWith(`/${folder}/`))
          request.url = files + url.slice(folder.length + 2);
        next();
      });
    },
    // Not emitFile: the build's report would list every one of the files.
    writeBundle() {
      // No picture is made yet.
      if (!existsSync(source)) return;
      cpSync(source, join(outDir, folder), {
        recursive: true,
        filter: (file) =>
          file.endsWith(extension) || statSync(file).isDirectory(),
      });
    },
  };
};

// docs/contracts/app.md, Offline start: the strokes of the handwriting
// characters are one file of the build, which lib/strokes imports, so they are
// stored with the app. No other character's are shipped.
const DATA = resolve(import.meta.dirname, "../data");
const STROKES = "virtual:strokes";
// The licence asks that a changed file says how and when it was changed
// (ARPHICPL.TXT, 2a). `/*!` keeps the comment in the built file.
const NOTICE = `/*! Stroke data from hanzi-writer-data 2.0.1, derived from the Arphic PL
fonts, under the Arphic Public License: /licenses/strokes-ARPHICPL.txt
Changed on 2026-12-26: the files of single characters were put into this one
script, and the characters outside HSK 1 to 3 handwriting left out. */
`;
const strokeData = (): Plugin => {
  let building = false;
  return {
    name: "stroke-data",
    configResolved(config) {
      building = config.command === "build";
    },
    // Added after the code is made small, which drops comments.
    outputOptions: (options) => ({
      ...options,
      postBanner: (chunk) => (chunk.name === "strokes" ? NOTICE : ""),
    }),
    buildStart() {
      // In the build even before a screen imports it.
      if (building)
        this.emitFile({
          type: "chunk",
          id: STROKES,
          name: "strokes",
          // Or its export, which nothing imports yet, is left out.
          preserveSignature: "strict",
        });
    },
    resolveId: (id) => (id === STROKES ? `\0${STROKES}` : undefined),
    load(id) {
      if (id !== `\0${STROKES}`) return undefined;
      const read = (path: string) => {
        const file = join(DATA, path);
        this.addWatchFile(file);
        return JSON.parse(readFileSync(file, "utf8")) as unknown;
      };
      const chars = readdirSync(join(DATA, "content/characters"))
        .filter((name) => /^hsk\d+\.json$/.test(name))
        .flatMap(
          (name) => read(`content/characters/${name}`) as { char: string }[],
        );
      const strokes = chars.map(({ char }) => [
        char,
        read(`strokes/${char}.json`),
      ]);
      return `export default ${JSON.stringify(Object.fromEntries(strokes))};`;
    },
    // The stroke data's licence asks for its text with every copy.
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "licenses/strokes-ARPHICPL.txt",
        source: readFileSync(join(DATA, "strokes/ARPHICPL.TXT")),
      });
    },
  };
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "VITE_");
  refuseSecretKey(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "");
  return {
    plugins: [
      react(),
      licenceNotices(),
      servedFiles("audio", ".mp4"),
      servedFiles("images", ".webp"),
      strokeData(),
      serviceWorker(),
    ],
    // The clips and pictures are outside app/.
    server: {
      fs: {
        allow: [
          import.meta.dirname,
          DATA,
          assetsOf("audio"),
          assetsOf("images"),
        ],
      },
    },
    test: {
      environment: "jsdom",
      // e2e/ is Playwright's.
      include: [
        "src/**/*.test.{ts,tsx}",
        "sw/**/*.test.ts",
        "scripts/**/*.test.mjs",
      ],
      // A zone with clock changes, so that date arithmetic is tested across one.
      env: { TZ: "Europe/Madrid" },
      setupFiles: "./src/test-setup.ts",
      // A test waits for a state, not for a time. A screen with a thousand
      // words takes seconds to draw in jsdom on a busy computer.
      testTimeout: 20_000,
      coverage: {
        include: ["src/**/*.{ts,tsx}"],
        // docs/code-standards.md §3: every lib/ module is fully covered.
        thresholds: {
          "src/lib/**": {
            lines: 100,
            functions: 100,
            statements: 100,
            branches: 100,
          },
        },
      },
    },
  };
});
