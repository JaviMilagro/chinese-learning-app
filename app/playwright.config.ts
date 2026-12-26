// The browser tests: what only a browser can say about the screens. CI uses
// Playwright's Chromium, when CI is set. Without it they need the installed
// Microsoft Edge.

import { defineConfig } from "@playwright/test";

// Its own server, never one already there: that could be another checkout's.
// E2E_PORT picks another port when this one is taken.
const port = process.env.E2E_PORT ?? "5199";
const address = `http://localhost:${port}`;

export default defineConfig({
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
    },
  },
});
