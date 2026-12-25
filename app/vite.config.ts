import react from "@vitejs/plugin-react";
import { cpSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadEnv, normalizePath, type Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { writeServiceWorker } from "./sw/build.ts";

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

// The fonts' licence (OFL 1.1) asks for its text with every copy of the fonts.
// Every font package the app depends on.
const FONTS = Object.keys(
  (
    JSON.parse(
      readFileSync(new URL("./package.json", import.meta.url), "utf8"),
    ) as { dependencies: Record<string, string> }
  ).dependencies,
).filter((name) => name.startsWith("@fontsource"));
const fontLicences = (): Plugin => ({
  name: "font-licences",
  generateBundle() {
    for (const font of FONTS)
      this.emitFile({
        type: "asset",
        fileName: `licenses/${font.replace("/", "-")}.txt`,
        source: readFileSync(
          new URL(`./node_modules/${font}/LICENSE`, import.meta.url),
          "utf8",
        ),
      });
  },
});

// docs/contracts/content.md, Serving: the clips of assets/audio/ are served by
// the app's own host under /audio/, where lib/audio's audioUrl points. The
// build copies them; the development server reads them where they are.
const AUDIO = resolve(import.meta.dirname, "../assets/audio");
const audioFiles = (): Plugin => {
  let outDir = "";
  return {
    name: "audio-files",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      // Vite's own file serving answers Range requests, which Safari needs.
      const files = `/@fs/${encodeURI(normalizePath(AUDIO).replace(/^\//, ""))}/`;
      server.middlewares.use((request, _response, next) => {
        request.url = request.url?.replace(/^\/audio\//, files);
        next();
      });
    },
    // Not emitFile: the build's report would list every one of the clips.
    writeBundle() {
      cpSync(AUDIO, join(outDir, "audio"), {
        recursive: true,
        filter: (file) => file.endsWith(".mp4") || statSync(file).isDirectory(),
      });
    },
  };
};

// docs/contracts/app.md, Offline start. After every other file is written.
const serviceWorker = (): Plugin => {
  let outDir = "";
  // Not after a build that failed: its missing files would hide why.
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
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "VITE_");
  refuseSecretKey(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "");
  return {
    plugins: [react(), fontLicences(), audioFiles(), serviceWorker()],
    // The clips are outside app/.
    server: {
      fs: {
        allow: [
          import.meta.dirname,
          resolve(import.meta.dirname, "../data"),
          AUDIO,
        ],
      },
    },
    test: {
      environment: "jsdom",
      // e2e/ is Playwright's.
      include: ["src/**/*.test.{ts,tsx}", "sw/**/*.test.ts"],
      // A zone with clock changes, so that date arithmetic is tested across one.
      env: { TZ: "Europe/Madrid" },
      setupFiles: "./src/test-setup.ts",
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
