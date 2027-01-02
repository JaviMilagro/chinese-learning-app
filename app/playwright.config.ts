// The browser tests: what only a browser can say about the screens. CI uses
// Playwright's Chromium, when CI is set. Without it they need the installed
// Microsoft Edge.

import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GAMES, PAPERS, SETS } from "./e2e/papers";

// Its own server, never one already there: that could be another checkout's.
// E2E_PORT picks another port when this one is taken.
const port = process.env.E2E_PORT ?? "5199";
const address = `http://localhost:${port}`;

// Where e2e/built.ts keeps the build of this run. The workers inherit it.
process.env.E2E_BUILD ??= join(tmpdir(), `app-build-${String(process.pid)}`);

export default defineConfig({
  globalTeardown: "./e2e/built.ts",
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL: address,
    channel: process.env.CI ? "chromium" : "msedge",
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: `npm run dev -- --port ${port} --strictPort`,
    url: `${address}/showcase.html`,
    reuseExistingServer: false,
    // A stand-in project, which the tests answer with page.route. These win
    // over an app/.env, so no test reaches a real one. Neither is a secret.
    env: {
      VITE_SUPABASE_URL: "https://supabase.test",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      VITE_API_URL: "https://api.test",
      VITE_SERVER_SLEEPS: "true",
      // The made-up papers and speaking sets. Not set for the whole process: knip reads
      // this file and then vite.config.ts, which would refuse it.
      EXAMS_DIR: PAPERS,
      SPEAKING_DIR: SETS,
      GAMES_DIR: GAMES,
    },
  },
});
