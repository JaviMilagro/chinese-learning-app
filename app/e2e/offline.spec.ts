// docs/contracts/app.md, Offline start. The production build in a real browser,
// served by a server of this file's own, which can be stopped or given a newer
// version.

import {
  chromium,
  expect,
  test,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { execSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { writeServiceWorker } from "../sw/build";
import { signedIn } from "./learner";

// A free port, kept: a browser opened again must find the same address.
let port = 0;
const address = () => `http://localhost:${String(port)}`;
const TYPES: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".mp4": "video/mp4",
};

const work = mkdtempSync(join(tmpdir(), "offline-"));
const V1 = join(work, "v1");
const V2 = join(work, "v2");
let root = V1;
let server: Server;

// Like a host of a single-page app: what it does not have gets the page, 200.
const start = () =>
  new Promise<void>((listening) => {
    server = createServer((request, response) => {
      const { pathname } = new URL(request.url ?? "/", address());
      let file = join(root, decodeURI(pathname));
      let type = TYPES[extname(pathname)];
      let body: Buffer;
      try {
        if (!type) throw new Error("not a file");
        body = readFileSync(file);
      } catch {
        file = join(root, "index.html");
        type = "text/html";
        body = readFileSync(file);
      }
      response.writeHead(200, { "content-type": type }).end(body);
    });
    server.listen(port, () => {
      port = (server.address() as AddressInfo).port;
      listening();
    });
  });
const stop = () =>
  new Promise((stopped) => {
    server.close(stopped);
    server.closeAllConnections();
  });

const assetNamed = (folder: string, start: string) => {
  const found = readdirSync(join(folder, "assets")).find(
    (name) => name.startsWith(start) && name.endsWith(".js"),
  );
  if (!found) throw new Error(`no ${start} in the build`);
  return found;
};

// A newer version: two of its files have new names, and the old ones are gone.
function buildNewer() {
  cpSync(V1, V2, { recursive: true });
  const renamed = ["index-", "hsk3-"].map((start) => [
    assetNamed(V1, start),
    `${start}newer.js`,
  ]);
  for (const [from = "", to = ""] of renamed)
    renameSync(join(V2, "assets", from), join(V2, "assets", to));
  const texts = readdirSync(join(V2, "assets"))
    .filter((name) => name.endsWith(".js"))
    .map((name) => join(V2, "assets", name));
  for (const file of [...texts, join(V2, "index.html")]) {
    let text = readFileSync(file, "utf8");
    for (const [from = "", to = ""] of renamed)
      text = text.replaceAll(from, to);
    writeFileSync(file, text);
  }
  writeServiceWorker(V2);
}

test.beforeAll(async () => {
  test.setTimeout(120_000);
  execSync(`npx vite build --outDir "${V1}" --emptyOutDir`, {
    env: {
      ...process.env,
      VITE_SUPABASE_URL: "https://supabase.test",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    },
    stdio: "pipe",
  });
  buildNewer();
  await start();
});
test.afterAll(async () => {
  await stop();
  // A browser may still be letting go of its files.
  rmSync(work, { recursive: true, force: true, maxRetries: 10 });
});
test.beforeEach(() => {
  root = V1;
});

// A browser with its storage on disk, so that it can be closed and opened
// again, with a signed-in learner at HSK 2.
async function open(folder: string): Promise<BrowserContext> {
  const context = await chromium.launchPersistentContext(folder, {
    channel: process.env.CI ? "chromium" : "msedge",
    baseURL: address(),
  });
  await signedIn(context);
  return context;
}

const profile = () => mkdtempSync(join(work, "browser-"));
const words = (page: Page) =>
  expect(page.getByRole("heading", { name: /^HSK 2 · / })).toBeVisible();
const stored = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
const scriptOf = (page: Page) =>
  page.locator("script[type=module]").getAttribute("src");

test("an app opened once starts with no connection", async () => {
  const folder = profile();
  const first = await open(folder);
  const online = await first.newPage();
  await online.goto("/");
  await words(online);
  await stored(online);
  await first.close();

  await stop();
  const again = await open(folder);
  try {
    await again.setOffline(true);
    const page = await again.newPage();
    await page.goto("/");
    await words(page);
    await expect(page.getByRole("button", { name: "Profile" })).toBeVisible();
    // The Chinese font too.
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const faces = await document.fonts.load(
            '16px "Noto Sans SC Variable"',
            "汉",
          );
          return faces.length;
        }),
      )
      .toBeGreaterThan(0);
  } finally {
    await again.close();
    await start();
  }
});

test("a newer version waits, and an open tab keeps all its files", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await words(tab);
  await stored(tab);
  const old = await scriptOf(tab);
  const files = [
    ...readFileSync(join(V1, "sw.js"), "utf8").matchAll(/"(\/assets\/[^"]+)"/g),
  ].map(([, file = ""]) => file);

  root = V2;
  await tab.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
  });
  await expect
    .poll(() =>
      tab.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        return registration?.waiting?.state;
      }),
    )
    .toBe("installed");

  // Every file of the open tab's version is still itself, the gone ones too.
  const broken = await tab.evaluate(async (paths) => {
    const answers = await Promise.all(paths.map((path) => fetch(path)));
    return paths.filter(
      (_, i) =>
        !answers[i]?.ok ||
        answers[i].headers.get("content-type")?.includes("text/html"),
    );
  }, files);
  expect(files.length).toBeGreaterThan(100);
  expect(broken).toEqual([]);
  // Nor does a second tab, or a reload, jump ahead of the first.
  const second = await context.newPage();
  await second.goto("/");
  expect(await scriptOf(second)).toBe(old);
  await second.reload();
  expect(await scriptOf(second)).toBe(old);

  // Once every tab is closed, the next one is the new version's.
  const blank = await context.newPage();
  await tab.close();
  await second.close();
  await expect(async () => {
    const next = await context.newPage();
    try {
      await next.goto("/");
      expect(await scriptOf(next)).toBe("/assets/index-newer.js");
      await words(next);
      expect(await next.evaluate(() => caches.keys())).toHaveLength(1);
    } finally {
      await next.close();
    }
  }).toPass();
  await blank.close();
  await context.close();
});

test("sign-in links and the server's answers are left alone", async () => {
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await words(page);
  await stored(page);
  const fromWorker: string[] = [];
  const seen: string[] = [];
  page.on("response", (response) => {
    seen.push(response.url());
    if (response.fromServiceWorker()) fromWorker.push(response.url());
  });

  for (const address of [
    "/sign-in?code=abc",
    "/sign-in?error=access_denied",
    "/?code=abc",
  ]) {
    const answer = await page.goto(address);
    expect(answer?.fromServiceWorker(), address).toBe(false);
  }
  const app = await page.goto("/vocabulary?tab=saved");
  expect(app?.fromServiceWorker()).toBe(true);
  await words(page);
  await page.evaluate(() => fetch("/rest/v1/profiles"));
  // The words come from the device, maybe before the server has answered.
  await expect
    .poll(() => seen.some((url) => url.startsWith("https://supabase.test/")))
    .toBe(true);
  expect(
    fromWorker.filter((url) => /supabase|rest|code=|error=/.test(url)),
  ).toEqual([]);

  const kept = await page.evaluate(async () => {
    const all: string[] = [];
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        all.push(request.url);
    return all;
  });
  expect(
    kept.filter(
      (url) => !url.startsWith(address()) || /\?|sign-in|rest|audio/.test(url),
    ),
  ).toEqual([]);
  await context.close();
});

test("the app's page is never stored as a file the server lacks", async () => {
  root = join(work, "incomplete");
  cpSync(V1, root, { recursive: true });
  rmSync(join(root, "assets", assetNamed(V1, "hsk1-")));
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await words(page);
  await expect
    .poll(() =>
      page.evaluate(async () => [
        (await navigator.serviceWorker.getRegistrations()).length,
        (await caches.keys()).length,
      ]),
    )
    .toEqual([0, 0]);
  await context.close();
});

test("a clip fetched ahead plays without a connection, in parts too", async () => {
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await words(page);
  await stored(page);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const ask = (url: string, range?: string) =>
    page.evaluate(
      async ([url, range]) => {
        try {
          const answer = await fetch(url, {
            headers: range ? { range } : {},
          });
          return {
            status: answer.status,
            range: answer.headers.get("content-range"),
            length: (await answer.arrayBuffer()).byteLength,
          };
        } catch {
          return null;
        }
      },
      [url, range ?? ""] as const,
    );
  const CLIP = "/audio/r11/vsay_10.mp4";
  const size = readFileSync(join(V1, CLIP)).length;
  // The first ask is for a part, as Safari's is: the whole clip is kept.
  expect(await ask(CLIP, "bytes=0-1")).toEqual({
    status: 206,
    range: `bytes 0-1/${String(size)}`,
    length: 2,
  });
  // A clip the server lacks gets the app's page, which is not kept.
  await ask("/audio/r11/none.mp4");
  const kept = () =>
    page.evaluate(async () => {
      const name = (await caches.keys()).find((n) => n.startsWith("clips-"));
      const cache = await caches.open(name ?? "");
      return (await cache.keys()).map(({ url }) => new URL(url).pathname);
    });
  expect(await kept()).toEqual([CLIP]);

  await stop();
  try {
    await context.setOffline(true);
    expect(await ask(CLIP)).toMatchObject({ status: 200, length: size });
    expect(await ask(CLIP, "bytes=-10")).toEqual({
      status: 206,
      range: `bytes ${String(size - 10)}-${String(size - 1)}/${String(size)}`,
      length: 10,
    });
    expect(await ask(CLIP, "bytes=100-")).toMatchObject({
      length: size - 100,
    });
    expect(await ask(CLIP, `bytes=${String(size)}-`)).toMatchObject({
      status: 416,
    });
    // A player gets it too, and not one never fetched.
    const load = (url: string) =>
      page.evaluate(
        (url) =>
          new Promise<string>((done) => {
            const audio = new Audio();
            audio.oncanplaythrough = () => {
              done("loaded");
            };
            audio.onerror = () => {
              done("failed");
            };
            audio.src = url;
            audio.load();
          }),
        url,
      );
    expect(await load(CLIP)).toBe("loaded");
    expect(await load("/audio/r11/vsay_11.mp4")).toBe("failed");
  } finally {
    await context.close();
    await start();
  }
});

test("with no room to keep a clip, it still plays", async () => {
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await words(page);
  await stored(page);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const [worker] = context.serviceWorkers();
  if (!worker) throw new Error("no service worker");
  await worker.evaluate(() => {
    Cache.prototype.put = () =>
      Promise.reject(new DOMException("full", "QuotaExceededError"));
  });
  expect(
    await page.evaluate(async () => {
      const answer = await fetch("/audio/r11/vsay_10.mp4", {
        headers: { range: "bytes=0-99" },
      });
      return [answer.status, (await answer.arrayBuffer()).byteLength];
    }),
  ).toEqual([206, 100]);
  await context.close();
});
