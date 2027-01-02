// The published build's sign-in (docs/account.md §9, decision 8): the agreement
// is in view with the button it speaks of, on a low phone too. Its settings are
// not those of the other specs, so it has a development server of its own.

import { expect, test } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer, type ViteDevServer } from "vite";

const SETTINGS = {
  VITE_SUPABASE_URL: "https://supabase.test",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  VITE_API_URL: "https://api.test",
  VITE_SIGN_IN: "password",
  VITE_AI_PROVIDER: "deepseek",
};

let server: ViteDevServer;
let cache: string;
let address: string;

test.beforeAll(async () => {
  const before = { ...process.env };
  Object.assign(process.env, SETTINGS);
  // Its own cache, or it and the other server would rewrite each other's.
  cache = mkdtempSync(join(tmpdir(), "app-consent-"));
  try {
    server = await createServer({
      root: resolve(import.meta.dirname, ".."),
      cacheDir: cache,
      server: { port: 0 },
      logLevel: "error",
    });
    await server.listen();
  } finally {
    process.env = before;
  }
  const { port } = server.httpServer?.address() as AddressInfo;
  address = `http://localhost:${String(port)}/sign-in`;
});

test.afterAll(async () => {
  await server.close();
  rmSync(cache, { recursive: true, force: true, maxRetries: 10 });
});

for (const [width, height] of [
  [320, 568],
  [375, 667],
  [390, 664],
] as const)
  test(`the agreement and Sign in are in view at ${String(width)} x ${String(height)}`, async ({
    page,
  }) => {
    await page.route("https://supabase.test/**", (route) =>
      route.fulfill({
        status: 400,
        json: { code: 400, error_code: "invalid_credentials", msg: "no" },
      }),
    );
    await page.setViewportSize({ width, height });
    await page.goto(address);
    const agreed = page.getByText(/^By signing in you agree/);
    const button = page.getByRole("button", { name: "Sign in", exact: true });
    const inView = async () => {
      await expect(agreed).toBeInViewport({ ratio: 1 });
      await expect(button).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => scrollY)).toBe(0);
    };
    await inView();

    // And with a refusal said over them.
    await page.getByLabel("Email address").fill("learner@example.com");
    await page.getByLabel("Password", { exact: true }).fill("wrong");
    await button.click();
    await expect(page.getByRole("alert")).toHaveText(
      "That email and password do not match.",
    );
    await page.evaluate(() => {
      scrollTo(0, 0);
    });
    await inView();
  });
