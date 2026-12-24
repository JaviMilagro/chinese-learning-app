// The browser tests: what only a browser can say about the screens. CI uses
// Playwright's Chromium; a developer's machine may use the installed Edge.

import { defineConfig } from "@playwright/test";

const address = "http://localhost:5199";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL: address,
    channel: process.env.CI ? "chromium" : "msedge",
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: "npm run dev -- --port 5199 --strictPort",
    url: `${address}/showcase.html`,
    reuseExistingServer: !process.env.CI,
  },
});
