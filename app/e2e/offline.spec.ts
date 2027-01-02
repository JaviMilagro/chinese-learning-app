// docs/contracts/app.md, Offline start. The production build in a real browser,
// served by a server of this file's own, which can be stopped or given a newer
// version.

import { answer, buildRound } from "./buildGame";
import {
  chromium,
  expect,
  test,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import {
  copyFileSync,
  cpSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative } from "node:path";
import { writeServiceWorker } from "../sw/build";
import { fits } from "./fits";
import { scaleText } from "./text";
import { builtApp } from "./built";
import { settle } from "./settle";
import { keptMock, signedIn } from "./learner";
import { write } from "./pen";
import { countUnsent, keepReviews } from "./reviews";
import { listen, playRound } from "./toneGame";

// An install on a loaded machine can take longer than a poll waits.
const SLOW = { timeout: 20_000 };
// Each test stores the whole app, some more than once, beside the other files'
// tests: more than 30 s on a loaded machine.
test.describe.configure({ timeout: 60_000 });

// A free port, kept: a browser opened again must find the same address.
let port = 0;
const address = () => `http://localhost:${String(port)}`;
const TYPES: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".html": "text/html",
  ".mp4": "video/mp4",
  ".webp": "image/webp",
  // The home screen's files (public/).
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

const work = mkdtempSync(join(tmpdir(), "offline-"));
// The build of the run, shared with other specs and only read here.
let V1 = "";
const V2 = join(work, "v2");
const V3 = join(work, "v3");
const OFF = join(work, "off");
// A test's own answer to some requests; false leaves one to the folder.
let instead:
  ((request: IncomingMessage, response: ServerResponse) => boolean) | undefined;
let root = "";
let server: Server;

// Like a host of a single-page app: what it does not have gets the page, 200.
const start = () =>
  new Promise<void>((listening) => {
    server = createServer((request, response) => {
      if (instead?.(request, response)) return;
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

const scripts = (folder: string) =>
  readdirSync(join(folder, "assets")).filter((name) => name.endsWith(".js"));
// The files of the sections' screens, one for each section, named after the
// file that exports them: routes, or a second one such as profileRoutes.
const SECTION = /^(?:routes|\w+Routes)-.*\.js$/;
const sectionsOf = (folder: string) =>
  scripts(folder).filter((name) => SECTION.test(name));

// The script the page starts with: a build may name other files "index-" too.
const entryOf = (folder: string) => {
  const html = readFileSync(join(folder, "index.html"), "utf8");
  const found = /<script[^>]+src="\/assets\/([^"]+)"/.exec(html)?.[1];
  if (!found) throw new Error("no entry script in the build");
  return found;
};

// A copy of a build, to change some files of. The recordings and pictures,
// which nothing changes, are linked: copying the thousands there are takes most
// of a minute on a busy computer.
function copyBuild(from: string, to: string) {
  const all = readdirSync(from, { recursive: true, withFileTypes: true });
  for (const entry of all) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    const copy = join(to, relative(from, file));
    mkdirSync(dirname(copy), { recursive: true });
    if (/\.(mp4|webp)$/.test(entry.name)) linkSync(file, copy);
    else copyFileSync(file, copy);
  }
}

// A newer version: some of its files have new names, and the old ones are gone.
// Every section's screens are among them, however many sections there are.
function buildNewer(folder: string, ending: string) {
  copyBuild(V1, folder);
  const textOf = (name: string) =>
    readFileSync(join(V1, "assets", name), "utf8");
  const renamed = new Map([
    [entryOf(V1), `index-${ending}.js`],
    [assetNamed(V1, "hsk3-"), `hsk3-${ending}.js`],
    ...sectionsOf(V1).map(
      (name, i) => [name, `routes-${ending}${String(i)}.js`] as const,
    ),
  ]);
  // As in a real build, a file that names a renamed one changes, so it gets a
  // new name too: under its old one, the stored copy would pass for it.
  for (let found = 0; found !== renamed.size;) {
    found = renamed.size;
    for (const name of scripts(V1))
      if (
        !renamed.has(name) &&
        [...renamed.keys()].some((old) => textOf(name).includes(old))
      )
        renamed.set(name, name.replace(/\.js$/, `-${ending}.js`));
  }
  for (const [from, to] of renamed)
    renameSync(join(folder, "assets", from), join(folder, "assets", to));
  const texts = scripts(folder).map((name) => join(folder, "assets", name));
  for (const file of [...texts, join(folder, "index.html")]) {
    let text = readFileSync(file, "utf8");
    for (const [from, to] of renamed) text = text.replaceAll(from, to);
    writeFileSync(file, text);
  }
  writeServiceWorker(folder);
}

test.beforeAll(async () => {
  test.setTimeout(120_000);
  V1 = await builtApp();
  buildNewer(V2, "newer");
  buildNewer(V3, "newest");
  copyBuild(V1, OFF);
  cpSync("sw/off.js", join(OFF, "sw.js"));
  await start();
});
test.afterAll(async () => {
  await stop();
  // A browser may still be letting go of its files.
  rmSync(work, { recursive: true, force: true, maxRetries: 10 });
});
test.beforeEach(() => {
  root = V1;
  instead = undefined;
});

// A browser with its storage on disk, so that it can be closed and opened
// again, with a signed-in learner at HSK 2.
async function open(
  folder: string,
  serviceWorkers: "allow" | "block" = "allow",
): Promise<BrowserContext> {
  const context = await chromium.launchPersistentContext(folder, {
    channel: process.env.CI ? "chromium" : "msedge",
    baseURL: address(),
    serviceWorkers,
  });
  await signedIn(context);
  return context;
}

const profile = () => mkdtempSync(join(work, "browser-"));
// Home with the learner's own name: the app has started.
const home = (page: Page) => expect(page.getByText("nǐ hǎo")).toBeVisible();
// Vocabulary with its words, which only its own files can show.
const vocabulary = async (page: Page) => {
  await page.getByRole("tab", { name: "Browse" }).click();
  await expect(page.getByText("497 words")).toBeVisible();
};
// As a link would, with no page load.
const goWithin = (page: Page, path: string) =>
  page.evaluate((to) => {
    history.pushState({}, "", to);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);
// Vocabulary's words under the dialog, which lets no tap through: the address
// is changed as a link would.
const vocabularyUnder = async (page: Page) => {
  await goWithin(page, "/vocabulary?tab=browse");
  await expect(page.getByText("497 words")).toBeVisible();
};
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
  await home(online);
  await stored(online);
  await first.close();

  await stop();
  const again = await open(folder);
  try {
    await again.setOffline(true);
    const page = await again.newPage();
    await page.goto("/");
    await home(page);
    await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
    // A section never opened before: its screens were stored too.
    await page.getByRole("link", { name: /Vocabulary/ }).click();
    await vocabulary(page);
    // The strokes of the 250 handwriting characters, though no screen here
    // has asked for them.
    expect(
      await page.evaluate(
        async (path) =>
          Object.keys(((await import(path)) as { default: object }).default)
            .length,
        `/assets/${assetNamed(V1, "strokes-")}`,
      ),
    ).toBe(250);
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

// docs/vocabulary.md 5.7, Offline: a round fetches its clips at its start, and
// Tones only asks for words whose clip is on the device.
test("a round of Tones is played with no connection", async () => {
  const context = await open(profile());
  try {
    const page = await context.newPage();
    await listen(page);
    await page.goto("/");
    await home(page);
    await stored(page);
    await page.goto("/vocabulary/games/tones");
    await playRound(page);
    await stop();
    await context.setOffline(true);
    await page.goto("/vocabulary/games/tones");
    // The first word sounds with no connection; a tap asks for it again where
    // the browser wanted one.
    await page.getByRole("button", { name: "Play" }).click();
    await expect
      .poll(() =>
        page.evaluate(() => window.heard.some((h) => h.event === "ended")),
      )
      .toBe(true);
    await playRound(page);
    await expect(
      page.getByRole("heading", { name: "Round done" }),
    ).toBeVisible();
  } finally {
    await context.close();
    await start();
  }
});

test("a round of Build the sentence is played with no connection", async () => {
  const context = await open(profile());
  try {
    const page = await context.newPage();
    await listen(page);
    await page.goto("/");
    await home(page);
    await stored(page);
    await stop();
    await context.setOffline(true);
    await page.goto("/vocabulary/games/sentences");
    // A clip that is not on the device is said to be unavailable.
    const next = page.getByRole("button", { name: "Next" });
    while (!(await answer(page)).audio) await next.click();
    await expect(page.getByText("Audio unavailable offline")).toBeVisible();
    await next.click();
    await buildRound(page);
    await expect(
      page.getByRole("heading", { name: "Round done" }),
    ).toBeVisible();
  } finally {
    await context.close();
    await start();
  }
});

// The stroke data's licence (ARPHICPL.txt, 1 and 2a).
test("the build carries the strokes' licence, and says what was changed", () => {
  expect(readFileSync(join(V1, "licenses/strokes-ARPHICPL.txt"))).toEqual(
    readFileSync("../data/strokes/ARPHICPL.TXT"),
  );
  const script = readFileSync(join(V1, "assets", assetNamed(V1, "strokes-")));
  const notice = script.toString().split("*/")[0];
  expect(notice).toContain("hanzi-writer-data 2.0.1");
  expect(notice).toContain("/licenses/strokes-ARPHICPL.txt");
  expect(notice).toMatch(/Changed on \d{4}-\d{2}-\d{2}: /);
});

test("the build carries the notices of the packages in its code", () => {
  const notices = readFileSync(join(V1, "licenses/packages.html"), "utf8");
  for (const name of [
    "react",
    "react-dom",
    "@supabase/supabase-js",
    "hanzi-writer",
    "tslib",
  ])
    expect(notices).toMatch(new RegExp(`<h2>${name} \\d`));
});

test("a newer version waits, and an open tab keeps all its files", async () => {
  // Or an old section file would pass for the newer version's.
  expect(sectionsOf(V1).length).toBeGreaterThan(0);
  expect(sectionsOf(V2)).toHaveLength(sectionsOf(V1).length);
  expect(sectionsOf(V2).filter((n) => sectionsOf(V1).includes(n))).toEqual([]);
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  const old = await scriptOf(tab);
  const files = [
    ...readFileSync(join(V1, "sw.js"), "utf8").matchAll(/"(\/assets\/[^"]+)"/g),
  ].map(([, file = ""]) => file);

  // A file that did not change is not downloaded again.
  const unchanged = `/assets/${assetNamed(V1, "strokes-")}`;
  expect(scripts(V2).map((name) => `/assets/${name}`)).toContain(unchanged);
  let asked = 0;
  instead = (request) => {
    if (request.url === unchanged) asked += 1;
    return false;
  };
  root = V2;
  await tab.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
  });
  await expect
    .poll(
      () =>
        tab.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          return registration?.waiting?.state;
        }),
      SLOW,
    )
    .toBe("installed");
  expect(asked).toBe(0);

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
  // Every section's files are stored, so that it opens with no connection.
  expect(files).toEqual(
    expect.arrayContaining(
      readdirSync(join(V1, "assets"))
        .filter((name) => SECTION.test(name))
        .map((name) => `/assets/${name}`),
    ),
  );
  expect(broken).toEqual([]);
  // The open tab can still open a section it had not yet asked for.
  await vocabularyUnder(tab);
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
      await home(next);
      // The newer version's own section files, not only the ones it starts on.
      await next.getByRole("link", { name: /Vocabulary/ }).click();
      await vocabulary(next);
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
  await home(page);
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
  await expect(page.getByRole("heading", { name: "Vocabulary" })).toBeVisible();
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
  // Only the install asks for this file here: the learner is at HSK 2.
  let asked = 0;
  instead = (request) => {
    if (request.url?.includes("/assets/hsk1-")) asked += 1;
    return false;
  };
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await home(page);
  await expect.poll(() => asked, SLOW).toBeGreaterThan(0);
  await expect.poll(() => registrationsAndStores(page), SLOW).toEqual([0, 0]);
  await context.close();
});

test("a section that cannot be fetched shows the error screen, which reloads", async () => {
  let refused = 0;
  instead = (request, response) => {
    if (!SECTION.test((request.url ?? "").replace("/assets/", "")))
      return false;
    refused += 1;
    response.writeHead(503).end();
    return true;
  };
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await home(page);
  await page.getByRole("link", { name: /Vocabulary/ }).click();
  await expect(
    page.getByRole("heading", { name: "Something went wrong." }),
  ).toBeFocused();
  await expect(page.getByRole("link", { name: "Go to Home" })).toBeVisible();
  expect(refused).toBeGreaterThan(0);
  instead = undefined;
  await page.getByRole("button", { name: "Reload" }).click();
  await vocabulary(page);
  await context.close();
});

// With no stored copy, a page load here would lose the app.
test("offline, Back and Go to Home leave the error screen", async () => {
  const context = await open(profile(), "block");
  const page = await context.newPage();
  await page.goto("/");
  await home(page);
  await page.evaluate(() => {
    document.documentElement.dataset.sameDocument = "yes";
  });
  await context.setOffline(true);
  const crashed = page.getByRole("heading", { name: "Something went wrong." });
  const crash = async () => {
    await page.getByRole("link", { name: /Vocabulary/ }).click();
    await expect(crashed).toBeFocused();
  };
  await crash();
  await page.setViewportSize({ width: 320, height: 640 });
  await scaleText(page, 2);
  await fits(page);
  await page.goBack();
  await home(page);
  await crash();
  await page.getByRole("link", { name: "Go to Home" }).click();
  await home(page);
  await expect(page.locator("html")).toHaveAttribute(
    "data-same-document",
    "yes",
  );
  await context.close();
});

// docs/account.md §3.6: the lists above level 3 are not stored. One asked for
// with no connection must not call the whole app out of date.
test("the preview says it needs a connection, and reads on with one", async () => {
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/profile");
  await stored(page);
  await page.reload();
  const preview = page.getByRole("link", { name: /^Preview HSK 4/ });
  await expect(preview).toBeVisible();
  await context.setOffline(true);
  await preview.click();
  await expect(page.getByText("This list needs a connection.")).toBeVisible();
  await expect(
    page.getByText("A part of the app could not be loaded"),
  ).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByRole("list", { name: "HSK 4 words" })).toBeVisible(
    SLOW,
  );
  await context.close();
});

const update = (page: Page) =>
  page.evaluate(async () => {
    await (await navigator.serviceWorker.getRegistration())?.update();
  });
const workers = (page: Page) =>
  page.evaluate(async () => {
    const found = await navigator.serviceWorker.getRegistration();
    return {
      installing: found?.installing?.state,
      waiting: found?.waiting?.state,
    };
  });
// Each store and how many files it holds.
const stores = (page: Page) =>
  page.evaluate(async () =>
    Object.fromEntries(
      await Promise.all(
        (await caches.keys()).map(
          async (name) =>
            [name, (await (await caches.open(name)).keys()).length] as const,
        ),
      ),
    ),
  );
const registrationsAndStores = (page: Page) =>
  page.evaluate(async () => [
    (await navigator.serviceWorker.getRegistrations()).length,
    (await caches.keys()).length,
  ]);

// An open tab of V1 with V2 downloaded and waiting behind it.
async function withNewerWaiting() {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  const first = await stores(tab);
  root = V2;
  await update(tab);
  await expect
    .poll(async () => (await workers(tab)).waiting, SLOW)
    .toBe("installed");
  return { context, tab, first };
}

test("an install that fails takes nothing from the running version", async () => {
  const { context, tab, first } = await withNewerWaiting();
  // Rolled back to the running version, on a host that fails for one file.
  root = V1;
  let refused = 0;
  instead = (request, response) => {
    if (!request.url?.startsWith("/licenses/")) return false;
    refused += 1;
    response.writeHead(503).end();
    return true;
  };
  await update(tab);
  await expect.poll(() => refused, SLOW).toBeGreaterThan(0);
  await expect
    .poll(async () => (await workers(tab)).installing)
    .toBeUndefined();
  await expect.poll(() => stores(tab)).toMatchObject(first);
  await context.close();
});

test("a version taking over leaves a newer one's half-filled store", async () => {
  const { context, tab } = await withNewerWaiting();
  const versionOf = (folder: string) =>
    /VERSION = "(\w+)"/.exec(readFileSync(join(folder, "sw.js"), "utf8"))?.[1];
  const worker = async (folder: string) => {
    for (const found of context.serviceWorkers())
      if ((await found.evaluate("VERSION")) === versionOf(folder)) return found;
    throw new Error(`no worker of ${folder}`);
  };
  const second = await worker(V2);
  // A third version on a slow line: one of its files does not arrive yet.
  root = V3;
  let release: (() => void) | undefined;
  instead = (request, response) => {
    if (!request.url?.endsWith("index-newest.js")) return false;
    release = () => {
      response
        .writeHead(200, { "content-type": "text/javascript" })
        .end(readFileSync(join(V3, request.url ?? "")));
    };
    return true;
  };
  await update(tab);
  await expect.poll(() => release !== undefined).toBe(true);
  // With the last tab closed the second takes over, while the third installs.
  await context.newPage();
  await tab.close();
  await expect
    .poll(() => second.evaluate("self.serviceWorker.state"))
    .toBe("activated");
  release?.();
  const third = await worker(V3);
  await expect
    .poll(() => third.evaluate("self.serviceWorker.state"))
    .toBe("activated");

  await stop();
  try {
    await context.setOffline(true);
    const next = await context.newPage();
    await next.goto("/");
    expect(await scriptOf(next)).toBe("/assets/index-newest.js");
    await home(next);
  } finally {
    await context.close();
    await start();
  }
});

for (const [what, status, headers, body] of [
  [
    "a notice of maintenance",
    200,
    { "content-type": "text/html" },
    "<!doctype html><p>Down for maintenance</p>",
  ],
  ["sent on to another address", 302, { location: "/moved" }, ""],
] as const) {
  test(`the app's page is not stored when it is ${what}`, async () => {
    let asked = 0;
    // What the worker asks for, not the learner's own visit.
    instead = (request, response) => {
      const visit = request.headers["sec-fetch-mode"] === "navigate";
      if (request.url !== "/" || visit) return false;
      asked += 1;
      response.writeHead(status, headers).end(body);
      return true;
    };
    const context = await open(profile());
    const page = await context.newPage();
    await page.goto("/");
    await home(page);
    await expect.poll(() => asked, SLOW).toBeGreaterThan(0);
    await expect.poll(() => registrationsAndStores(page), SLOW).toEqual([0, 0]);
    await page.reload();
    await home(page);
    await context.close();
  });
}

test("the switch-off worker deletes what was stored and leaves the learner's", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  // A clip heard, so that there is a store of clips to delete too.
  await expect
    .poll(() => tab.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await tab.evaluate(async () => {
    await (await fetch("/audio/r11/vsay_10.mp4")).blob();
  });
  expect(
    await tab.evaluate(async () =>
      (await caches.keys()).filter((name) => name.startsWith("clips-")),
    ),
  ).toHaveLength(1);
  await tab.evaluate(async () => {
    localStorage.setItem("kept", "yes");
    await new Promise((done) => {
      indexedDB.open("kept").onsuccess = done;
    });
  });
  root = OFF;
  await update(tab);
  await expect
    .poll(async () => (await workers(tab)).waiting, SLOW)
    .toBe("installed");
  const found = context.serviceWorkers();
  const kinds = await Promise.all(
    found.map((worker) => worker.evaluate("typeof ENTRY")),
  );
  const off = found[kinds.indexOf("undefined")];
  if (!off) throw new Error("no switch-off worker");
  const blank = await context.newPage();
  await tab.close();
  // A visit before it has taken over would keep the old one in charge.
  await expect
    .poll(() => off.evaluate("self.serviceWorker.state"))
    .not.toMatch(/^(installed|activating)$/);
  const next = await context.newPage();
  await next.goto("/");
  await expect.poll(() => registrationsAndStores(next)).toEqual([0, 0]);
  const answer = await next.reload();
  expect(answer?.fromServiceWorker()).toBe(false);
  await home(next);
  expect(
    await next.evaluate(async () => [
      localStorage.getItem("kept"),
      (await indexedDB.databases()).some(({ name }) => name === "kept"),
    ]),
  ).toEqual(["yes", true]);
  await blank.close();
  await context.close();
});

test("a clip fetched ahead plays without a connection, in parts too", async () => {
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await home(page);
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

test("a clip that never answers is given up, and the button says so", async () => {
  let asked = 0;
  let dropped = 0;
  instead = (request, response) => {
    if (!request.url?.startsWith("/audio/")) return false;
    asked += 1;
    response.on("close", () => {
      dropped += 1;
    });
    return true;
  };
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await home(page);
  await stored(page);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  // The worker gives a clip up after 30 seconds: half the time a test has here,
  // on top of the install. Its clock runs ten times as fast, and says what it
  // was asked for.
  const [worker] = context.serviceWorkers();
  if (!worker) throw new Error("no service worker");
  await worker.evaluate(() => {
    const real = AbortSignal.timeout.bind(AbortSignal);
    const limits: number[] = [];
    Object.assign(globalThis, { limits });
    AbortSignal.timeout = (ms) => {
      limits.push(ms);
      return real(ms / 10);
    };
  });
  await page.getByRole("link", { name: /Vocabulary/ }).click();
  await vocabulary(page);
  const button = page.getByRole("button", { name: /^Play / }).first();
  await button.click();
  await expect.poll(() => asked).toBeGreaterThan(0);
  // The worker's limit, and nothing before it.
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(button).toHaveAccessibleName(/could not play/);
  expect(
    await worker.evaluate(
      () => (globalThis as unknown as { limits: number[] }).limits,
    ),
  ).toContain(30_000);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => dropped).toBe(asked);
  await context.close();
});

// docs/contracts/app.md, Recorded audio: play() has long answered when the file
// breaks, and the learner is still told.
test("a clip whose file breaks after its sound has begun says so", async () => {
  const file = readFileSync(join(V1, "audio/cafe_full.mp4"));
  let asked = 0;
  let drop: (() => void) | undefined;
  instead = (request, response) => {
    if (!request.url?.startsWith("/audio/")) return false;
    // Once dropped, nothing more arrives.
    if (asked++ > 0) {
      response.destroy();
      return true;
    }
    response.writeHead(200, {
      "content-type": "video/mp4",
      "content-length": String(file.length),
    });
    response.write(file.subarray(0, file.length / 2));
    drop = () => response.destroy();
    return true;
  };
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await home(page);
  await stored(page);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await page.getByRole("link", { name: /Vocabulary/ }).click();
  await vocabulary(page);
  const button = page.getByRole("button", { name: /^Play / }).first();
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  // Long enough to be heard, and far short of the half that came.
  await page.waitForTimeout(1500);
  await expect(button).not.toHaveAccessibleName(/could not play/);
  await context.setOffline(true);
  drop?.();
  await expect(button).toHaveAccessibleName(/could not play/, {
    timeout: 40_000,
  });
  await expect(page.getByText("Audio unavailable offline")).toBeVisible();
  await context.close();
});

test("a clip's first bytes are given before the whole of it has arrived", async () => {
  const CLIP = "/audio/r11/vsay_10.mp4";
  const file = readFileSync(join(V1, CLIP));
  let finish: (() => void) | undefined;
  instead = (request, response) => {
    if (request.url !== CLIP) return false;
    response.writeHead(200, {
      "content-type": "video/mp4",
      "content-length": String(file.length),
    });
    response.write(file.subarray(0, 100));
    finish = () => response.end(file.subarray(100));
    return true;
  };
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await home(page);
  await stored(page);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const ask = (range: string) =>
    page.evaluate(
      async ([url, range]) => {
        const answer = await fetch(url, { headers: { range } });
        return [answer.status, (await answer.arrayBuffer()).byteLength];
      },
      [CLIP, range] as const,
    );
  // The server has sent 100 bytes and holds the rest.
  expect(await ask("bytes=0-1")).toEqual([206, 2]);
  finish?.();
  expect(await ask("bytes=0-")).toEqual([206, file.length]);
  await context.close();
});

test("with no room to keep a clip, it still plays", async () => {
  const context = await open(profile());
  const page = await context.newPage();
  await page.goto("/");
  await home(page);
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

test("an install cut short leaves nothing behind for long", async () => {
  // A file that never arrives, until the browser is closed.
  let held = 0;
  instead = (request) => {
    if (!request.url?.includes("/assets/hsk1-")) return false;
    held += 1;
    return true;
  };
  const folder = profile();
  const first = await open(folder);
  const page = await first.newPage();
  await page.goto("/");
  await home(page);
  await expect.poll(() => held).toBeGreaterThan(0);
  await expect
    .poll(async () => Object.keys(await stores(page)))
    .toHaveLength(1);
  await first.close();

  instead = undefined;
  const again = await open(folder);
  const next = await again.newPage();
  await next.goto("/");
  await stored(next);
  expect(Object.keys(await stores(next))).toHaveLength(1);
  await again.close();
});

// Five words of HSK 1, due long ago and met, so that all three sessions open.
const DUE_ROWS = (
  JSON.parse(readFileSync("../data/content/words/hsk1.json", "utf8")) as {
    id: string;
  }[]
)
  .slice(0, 5)
  .map((word) => ({
    kind: "word",
    item_key: word.id,
    level: 1,
    source: "level",
    saved_at: null,
    saved_at_level: null,
    snapshot: null,
    started_at: "2026-03-02T00:00:00+00:00",
    reps: 1,
    interval_days: 3,
    ease: 2.5,
    lapses: 0,
    last_rating: null,
    last_reviewed_at: null,
    due_at: "2026-03-05T00:00:00+00:00",
  }));

// A review is on its way to the device as the next screen shows, and the app can
// be closed or loaded again at once. It must not wait for the page to be stored:
// not the first, nor one tapped while the screen is read again after it.
for (const [taps, name] of [
  [1, "a review"],
  [2, "a second review, tapped as the first is read back,"],
] as const) {
  test(`${name} is stored while the page is too busy to help`, async () => {
    const context = await open(profile());
    const server = await keepReviews(context);
    const page = await context.newPage();
    await page.goto("/");
    await home(page);
    await stored(page);
    server.offline = true;
    await page.goto("/vocabulary/learn");
    const known = page.getByRole("button", { name: /^Already know/ });
    await expect(known).toBeVisible();
    const [worker] = context.serviceWorkers();
    if (!worker) throw new Error("no service worker");
    // The taps, and from the moment the last one writes, a page that does nothing
    // else for a while: it hears no answer from its storage.
    await known.evaluate(
      (button: HTMLButtonElement, taps) =>
        new Promise<void>((tapped) => {
          // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the database
          const real = IDBDatabase.prototype.transaction;
          let writes = 0;
          let again = taps === 2;
          const busy = () => {
            const free = Date.now() + 3_000;
            while (Date.now() < free);
            document.body.dataset.freedAt = String(Date.now());
          };
          IDBDatabase.prototype.transaction = function (names, mode, options) {
            const transaction = real.call(this, names, mode, options);
            if (names === "queue" && mode === "readwrite") {
              writes += 1;
              if (writes === taps) {
                IDBDatabase.prototype.transaction = real;
                tapped();
                setTimeout(busy);
              }
            } else if (
              again &&
              writes === 1 &&
              Array.isArray(names) &&
              names.length === 3
            ) {
              // The screen reads after a write: the only one of three stores.
              again = false;
              queueMicrotask(() => {
                // The next card has a button of its own.
                [...document.querySelectorAll("button")]
                  .find((b) => b.textContent.startsWith("Already know"))
                  ?.click();
              });
            }
            return transaction;
          };
          button.click();
        }),
      taps,
    );
    const count = await worker.evaluate(countUnsent);
    const countedAt = Date.now();
    expect(count).toBe(taps);
    const body = page.locator("body");
    await expect(body).toHaveAttribute("data-freed-at", /\d/);
    // Long before the page was free, not as soon as it was: the page's clock and
    // this one can differ by a few milliseconds.
    expect(countedAt).toBeLessThan(
      Number(await body.getAttribute("data-freed-at")) - 1_000,
    );
    await context.close();
  });
}

// The same, with something to lose: a mock under way and reviews not yet sent.
test("a mock under way and unsent reviews pass to a newer version", async () => {
  const context = await open(profile());
  const server = await keepReviews(context);
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);

  server.offline = true;
  await tab.goto("/vocabulary/learn");
  const known = tab.getByRole("button", { name: /^Already know/ });
  for (let i = 0; i < 5; i++) await known.click();
  await expect(
    tab.getByRole("heading", { name: "New words learned" }),
  ).toBeVisible();
  // The summary shows before the device has stored the last review, and leaving
  // the page then could drop it.
  await expect.poll(() => tab.evaluate(countUnsent)).toBe(5);
  await tab.goto("/test/mock/mini");
  await tab.getByRole("button", { name: "Begin Listening" }).click(SLOW);
  const clock = tab.getByText(/^第 \d+ \/ \d+ 题$/);
  await expect(clock).toBeVisible();
  const choice = tab.locator("main button[aria-pressed]").first();
  await choice.click();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => keptMock(tab)).toMatch(/"answers":\{"/);
  // Which mock it is, and what was answered in it.
  const mine = async (page: Page) => {
    const { formId, resultId, answers } = JSON.parse(
      await keptMock(page),
    ) as Record<string, unknown>;
    return { formId, resultId, answers };
  };
  const before = await mine(tab);
  expect(server.sent).toEqual([]);

  root = V2;
  await tab.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
  });
  await expect
    .poll(
      () =>
        tab.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          return registration?.waiting?.state;
        }),
      SLOW,
    )
    .toBe("installed");

  const blank = await context.newPage();
  await tab.close();
  await expect(async () => {
    const next = await context.newPage();
    try {
      await next.goto("/test/mock/mini");
      expect(await scriptOf(next)).toBe("/assets/index-newer.js");
      // The mock goes on: its questions, not the screen that begins one.
      await expect(next.getByText(/^第 \d+ \/ \d+ 题$/)).toBeVisible();
      expect(await mine(next)).toEqual(before);
    } finally {
      await next.close();
    }
  }).toPass(SLOW);
  expect(server.sent).toEqual([]);

  server.offline = false;
  const again = await context.newPage();
  await again.goto("/");
  await expect.poll(() => server.sent.length, SLOW).toBe(5);
  expect(new Set(server.sent.map((row) => row.item_key)).size).toBe(5);
  await blank.close();
  await context.close();
});

// docs/contracts/app.md, Recorded audio: a session fetches its clips as it
// starts, so one never played before plays with no connection.
for (const [path, reveal] of [
  ["/vocabulary/review", "Show answer"],
  ["/vocabulary/learn", /^Add to review/],
  ["/vocabulary/quiz", /^A/],
] as const) {
  test(`${path}: a clip plays with no connection once it has started`, async () => {
    const context = await open(profile());
    const page = await context.newPage();
    await page.route("https://supabase.test/**/review_items*", (route) =>
      route.fulfill({ json: DUE_ROWS }),
    );
    await page.goto("/");
    await home(page);
    await stored(page);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    await page.goto(path);
    const first = page.getByRole("button", { name: reveal }).first();
    await expect(first).toBeVisible();
    await page.waitForLoadState("networkidle");
    await stop();
    try {
      await context.setOffline(true);
      await first.click();
      const play = page.getByRole("button", { name: /^Listen: / }).first();
      await play.click();
      await expect(play).toHaveAttribute("aria-pressed", "false");
      // Past the time a failed fetch takes to say so.
      await page.waitForTimeout(1000);
      await expect(play).not.toHaveAccessibleName(/could not play/);
    } finally {
      await context.close();
      await start();
    }
  });
}

// The build copies ui/shared.module.css into each stylesheet that takes a class
// of it, so an override must win whichever stylesheet comes after its own. The
// dev server, where the other browser tests run, has one copy.
test("what overrides a shared card holds after every later stylesheet", async () => {
  const context = await open(profile());
  const page = await context.newPage();
  const sheets = readdirSync(join(V1, "assets")).filter((name) =>
    name.endsWith(".css"),
  );
  // The card's gap with each stylesheet of the build, in turn, the last one.
  const gaps = (heading: string) =>
    page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: heading }) })
      .evaluate(async (card, names) => {
        const seen = new Set<string>();
        for (const name of names) {
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = `/assets/${name}`;
          await new Promise((loaded, failed) => {
            link.onload = loaded;
            link.onerror = failed;
            document.head.append(link);
          });
          seen.add(getComputedStyle(card).rowGap);
          link.remove();
        }
        return [...seen];
      }, sheets);

  await page.goto("/writing");
  expect(await gaps("Quick handwriting")).toEqual(["14px"]);
  await page.goto("/vocabulary");
  expect(await gaps("HSK 2 words")).toEqual(["8px"]);
  await page.goto("/vocabulary/learn");
  const known = page.getByRole("button", { name: /^Already know/ });
  for (let i = 0; i < 5; i++) await known.click();
  expect(await gaps("New words learned")).toEqual(["8px"]);
  await context.close();
});

// Traces `char` in the session that is open, and goes on to write it from
// memory.
async function traced(page: Page, char: string) {
  await write(page, char);
  await page.getByRole("button", { name: "Now from memory" }).click();
}

async function finish(page: Page, title: string) {
  await page.getByRole("button", { name: "Finish session" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  // As a learner leaves, so that what was written is shown with no restart.
  // The header's Back has the same name and comes first.
  await page.getByRole("button", { name: "Back to Writing" }).last().click();
}

// From the launcher: chooses `char`, misses it from memory, and practises it
// again from Review mistakes, where this time it is written.
async function missAndReview(page: Page, char: string) {
  await page.getByRole("link", { name: /^Choose characters/ }).click();
  await page.getByRole("button", { name: new RegExp(`^${char} `) }).click();
  await page.getByRole("button", { name: "Practise 1 character" }).click();
  await traced(page, char);
  await page.getByRole("button", { name: "I don’t remember" }).click();
  await finish(page, "Round complete");
  await expect(page.getByText("1 to review")).toBeVisible();
  await page.getByRole("link", { name: /Review mistakes/ }).click();
  await expect(
    page.getByRole("button", { name: new RegExp(`^${char} `) }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Practise 1 mistake" }).click();
  await traced(page, char);
  await write(page, char);
  await finish(page, "Nice work!");
  await page.getByRole("link", { name: /Review mistakes/ }).click();
  await expect(page.getByText("No mistakes to review")).toBeVisible();
  await page.getByRole("button", { name: "Back to Writing" }).click();
}

// Both tasks of HSK 2, pictures and all.
async function sentences(page: Page) {
  await page.getByRole("link", { name: /^Sentences/ }).click();
  for (const step of ["Next", "Finish"]) {
    await expect
      .poll(() =>
        page.locator("img").evaluate((e: HTMLImageElement) => e.naturalWidth),
      )
      .toBeGreaterThan(0);
    await page.getByRole("textbox").fill("我们一起学习。");
    await page
      .getByRole("button", { name: "Compare with a model sentence" })
      .click();
    await page.getByRole("button", { name: step }).click();
  }
  await expect(page.getByText("You wrote 2 sentences.")).toBeVisible();
  await page.getByRole("button", { name: "Back to Writing" }).last().click();
}

// docs/writing.md §4 (Choose, Trace, Recall, Review mistakes, Sentences) and
// §9 (Offline).
test("Writing from start to end, with a connection and without one", async () => {
  // Some twenty screens and a restart or three, on a computer others share.
  test.setTimeout(150_000);
  const context = await open(profile());
  const server = await keepReviews(context);
  const page = await context.newPage();
  await page.goto("/writing");
  await stored(page);
  await page.reload();

  // Each review the app sends, in order.
  const sent = () =>
    server.sent.map(
      (row) => `${String(row.item_key)} ${String(row.last_rating)}`,
    );
  // Days from a row's review to when it is due.
  const days = (row: Record<string, unknown> | undefined) =>
    (Date.parse(String(row?.due_at)) -
      Date.parse(String(row?.last_reviewed_at))) /
    86_400_000;
  // A character written cleanly after a miss: the miss, then when it comes back
  // (docs/srs.md, Next review).
  const learned = (char: string) => {
    const miss = server.sent.find((row) => row.item_key === char);
    expect(miss).toMatchObject({
      last_rating: "again",
      reps: 0,
      interval_days: 1,
      ease: 2.3,
      lapses: 0,
    });
    // Due at the start of the next day.
    expect(days(miss)).toBeGreaterThan(0);
    expect(days(miss)).toBeLessThan(1.1);
    const row = server.rows.get(`character ${char}`);
    expect(row).toMatchObject({
      last_rating: "easy",
      reps: 1,
      interval_days: 4,
      ease: 2.45,
      lapses: 0,
    });
    // Due at the start of the fourth day.
    expect(days(row)).toBeGreaterThan(2.9);
    expect(days(row)).toBeLessThan(4.1);
  };

  await missAndReview(page, "八");
  await expect.poll(sent).toEqual(["八 again", "八 easy"]);
  learned("八");
  await sentences(page);

  server.offline = true;
  await context.setOffline(true);
  await page.reload();
  await missAndReview(page, "人");
  await sentences(page);
  // What was written is kept through a restart, and then reaches the server.
  await page.reload();
  server.offline = false;
  await context.setOffline(false);
  await expect
    .poll(sent, SLOW)
    .toEqual(["八 again", "八 easy", "人 again", "人 easy"]);
  learned("人");
  await context.close();
});

// docs/contracts/app.md, A new version.

const offer = (page: Page) => page.getByText("A new version is ready.");
// A press on an answer of the dialog, which takes none until it has been read.
const press = async (page: Page, name: string) => {
  await expect(offer(page)).toBeVisible(SLOW);
  await settle(page);
  await page.getByRole("button", { name, exact: true }).click();
};
const takeIt = (page: Page) => press(page, "Update");
// Update and, in the same turn, another screen: before the new version can have
// taken over. The dialog is over the whole page, so the address is changed as a
// link would.
const takeItAndGo = async (page: Page, path: string) => {
  await expect(offer(page)).toBeVisible(SLOW);
  await settle(page);
  await page.evaluate((to) => {
    [...document.querySelectorAll("button")]
      .find((button) => button.textContent === "Update")
      ?.click();
    history.pushState({}, "", to);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);
};
const runs = (page: Page, script: string) =>
  expect(page.locator("script[type=module]")).toHaveAttribute(
    "src",
    script,
    SLOW,
  );
// Publishes V2 under an open tab and waits until it is all stored.
async function publishNewer(page: Page) {
  root = V2;
  await update(page);
  await expect
    .poll(async () => (await workers(page)).waiting, SLOW)
    .toBe("installed");
}
// Names only: opening a store that is being deleted would make it again.
const appStores = async (page: Page) =>
  (await page.evaluate(() => caches.keys())).filter((name) =>
    name.startsWith("app-"),
  );
// Gone once the page is loaded again.
const mark = (page: Page) =>
  page.evaluate(() => {
    document.documentElement.dataset.sameDocument = "yes";
  });
const unreloaded = (page: Page) =>
  expect(page.locator("html")).toHaveAttribute("data-same-document", "yes");

test("one tap on Update runs the new version on the same screen, with nothing lost", async () => {
  const context = await open(profile());
  const server = await keepReviews(context);
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  const old = await scriptOf(tab);

  server.offline = true;
  await tab.goto("/vocabulary/learn");
  const known = tab.getByRole("button", { name: /^Already know/ });
  for (let i = 0; i < 5; i++) await known.click();
  await expect(
    tab.getByRole("heading", { name: "New words learned" }),
  ).toBeVisible();
  await tab.goto("/test/mock/mini");
  await tab.getByRole("button", { name: "Begin Listening" }).click(SLOW);
  const clock = tab.getByText(/^第 \d+ \/ \d+ 题$/);
  await expect(clock).toBeVisible();
  const choice = tab.locator("main button[aria-pressed]").first();
  await choice.click();
  await expect.poll(() => keptMock(tab)).toMatch(/"answers":\{"/);
  const mine = async () => {
    const { formId, resultId, answers } = JSON.parse(
      await keptMock(tab),
    ) as Record<string, unknown>;
    return { formId, resultId, answers };
  };
  const before = await mine();

  // Never in a mock.
  await publishNewer(tab);
  await expect(offer(tab)).toHaveCount(0);

  await tab.goto("/test?tab=mock");
  await expect(offer(tab)).toBeVisible();
  // No tap, nothing changes: not even by loading the page again.
  await tab.reload();
  await expect(offer(tab)).toBeVisible();
  expect(await scriptOf(tab)).toBe(old);

  await takeIt(tab);
  await runs(tab, "/assets/index-newer.js");
  await expect(tab.getByRole("tab", { name: "HSK Mock" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(new URL(tab.url()).pathname + new URL(tab.url()).search).toBe(
    "/test?tab=mock",
  );
  await expect(offer(tab)).toHaveCount(0);
  // Signed in, the mock under way as it was, the reviews still to send.
  await tab.goto("/test/mock/mini");
  await expect(clock).toBeVisible();
  expect(await mine()).toEqual(before);
  expect(server.sent).toEqual([]);
  // The only tab: the old version's files are gone.
  await expect.poll(() => appStores(tab)).toHaveLength(1);

  server.offline = false;
  await tab.goto("/");
  await home(tab);
  await expect.poll(() => server.sent.length, SLOW).toBe(5);
  await context.close();
});

test("another open tab goes on with its own files until it is asked", async () => {
  const context = await open(profile());
  const tapped = await context.newPage();
  await tapped.goto("/profile");
  await stored(tapped);
  const old = await scriptOf(tapped);
  // One in the middle of a mock, one that has opened no section yet.
  const examined = await context.newPage();
  await examined.goto("/test/mock/mini");
  await examined.getByRole("button", { name: "Begin Listening" }).click(SLOW);
  await expect(examined.getByText(/^第 \d+ \/ \d+ 题$/)).toBeVisible();
  await mark(examined);
  const other = await context.newPage();
  await other.goto("/");
  await home(other);
  await mark(other);

  await publishNewer(tapped);
  await takeIt(tapped);
  await runs(tapped, "/assets/index-newer.js");

  expect(await appStores(tapped)).toHaveLength(2);
  // The server has the old files no more: they come from the device.
  await vocabularyUnder(other);
  await unreloaded(other);
  await expect(offer(other)).toBeVisible();
  expect(await scriptOf(other)).toBe(old);
  await unreloaded(examined);
  await expect(offer(examined)).toHaveCount(0);
  const choice = examined.locator("main button[aria-pressed]").first();
  await choice.click();
  await expect(choice).toHaveAttribute("aria-pressed", "true");

  await takeIt(other);
  await runs(other, "/assets/index-newer.js");
  expect(new URL(other.url()).pathname).toBe("/vocabulary");
  // The old stores go when a page starts and is the only one.
  expect(await appStores(other)).toHaveLength(2);
  await tapped.close();
  await examined.close();
  await other.reload();
  await expect.poll(() => appStores(other), SLOW).toHaveLength(1);
  await context.close();
});

test("Update works with no connection, all being stored already", async () => {
  const { context, tab } = await withNewerWaiting();
  await expect(offer(tab)).toBeVisible();
  await stop();
  try {
    await context.setOffline(true);
    await takeIt(tab);
    await runs(tab, "/assets/index-newer.js");
    await home(tab);
  } finally {
    await context.close();
    await start();
  }
});

test("nothing is offered until the new version is all stored", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  root = V2;
  let release: (() => void) | undefined;
  instead = (request, response) => {
    if (!request.url?.endsWith("index-newer.js")) return false;
    release = () => {
      response
        .writeHead(200, { "content-type": "text/javascript" })
        .end(readFileSync(join(V2, request.url ?? "")));
    };
    return true;
  };
  await update(tab);
  await expect.poll(() => release !== undefined, SLOW).toBe(true);
  expect((await workers(tab)).installing).toBe("installing");
  await expect(offer(tab)).toHaveCount(0);
  release?.();
  await expect(offer(tab)).toBeVisible(SLOW);
  await context.close();
});

test("an offer put off with Later comes back at the next start", async () => {
  const { context, tab } = await withNewerWaiting();
  await press(tab, "Later");
  await expect(offer(tab)).toHaveCount(0);
  await tab.getByRole("link", { name: "Profile" }).click();
  await expect(tab.getByRole("link", { name: "Change level" })).toBeVisible();
  await expect(offer(tab)).toHaveCount(0);
  await tab.reload();
  await expect(offer(tab)).toBeVisible();
  await context.close();
});

// The dialog, and whether it is in the middle of the screen and all on it.
const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "A new version is ready." });
const placed = (page: Page) =>
  dialog(page).evaluate((element) => {
    const box = element.firstElementChild?.getBoundingClientRect();
    if (!box) return [];
    return [
      box.left >= 0 && box.right <= innerWidth,
      box.top >= 0 && box.bottom <= innerHeight,
      Math.abs(box.top - (innerHeight - box.bottom)) <= 1,
    ];
  });

test("the offer is in the middle, also at 320 px with text twice its size", async () => {
  const { context, tab } = await withNewerWaiting();
  await tab.setViewportSize({ width: 320, height: 640 });
  await expect(dialog(tab)).toBeVisible();
  expect(await placed(tab)).toEqual([true, true, true]);
  await fits(tab);
  await scaleText(tab, 2);
  expect(await placed(tab)).toEqual([true, true, true]);
  await fits(tab);
  // Both answers are there to press.
  for (const name of ["Later", "Update"])
    await expect(tab.getByRole("button", { name })).toBeInViewport({
      ratio: 1,
    });
  await context.close();
});

test("the offer waits for a sheet to close, holds the focus, and gives it back", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/profile");
  await stored(tab);
  const opener = tab.getByRole("button", { name: "Credits" });
  await opener.press("Enter");
  await publishNewer(tab);
  await expect(dialog(tab)).toHaveCount(0);
  await tab.keyboard.press("Escape");
  const heading = dialog(tab).getByRole("heading");
  await expect(heading).toBeFocused();
  // Neither answer looks chosen; the keyboard's ring comes with the keyboard.
  await expect(heading).toHaveCSS("outline-style", "none");
  await tab.keyboard.press("Tab");
  const later = tab.getByRole("button", { name: "Later" });
  await expect(later).toBeFocused();
  await expect(later).not.toHaveCSS("outline-style", "none");
  // Nothing behind it is reached.
  for (let i = 0; i < 5; i += 1) {
    await tab.keyboard.press("Tab");
    expect(
      await tab.evaluate(() => {
        const at = document.activeElement;
        return at === document.body || at?.closest("dialog")
          ? "in"
          : at?.outerHTML.slice(0, 200);
      }),
      `Tab press ${String(i + 1)}`,
    ).toBe("in");
  }
  await tab.keyboard.press("Escape");
  await expect(dialog(tab)).toHaveCount(0);
  await expect(opener).toBeFocused();
  await context.close();
});

test("Update turns the switch-off worker on at once", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  root = OFF;
  await update(tab);
  await mark(tab);
  await takeIt(tab);
  // Loaded again, which the mark does not live through.
  await expect(tab.locator("html")).not.toHaveAttribute(
    "data-same-document",
    "yes",
    SLOW,
  );
  await home(tab);
  await expect.poll(() => tab.evaluate(() => caches.keys()), SLOW).toEqual([]);
  const answer = await tab.reload();
  expect(answer?.fromServiceWorker()).toBe(false);
  await home(tab);
  await context.close();
});

// A recording the server never answers is asked for, and left hanging. Only
// one: the browser keeps few connections, and the new version needs the rest.
// Gives when it was asked for, after which the worker waits 30 s for it.
async function hangRecording(tab: Page) {
  let since = 0;
  instead = (request) => {
    if (since || !request.url?.startsWith("/audio/")) return false;
    since = Date.now();
    return true;
  };
  await tab.goto("/vocabulary/learn");
  await expect.poll(() => since, SLOW).toBeGreaterThan(0);
  return since;
}

test("a download under way at the tap is given up, and nothing breaks", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  const since = await hangRecording(tab);
  await tab.goto("/vocabulary");
  await publishNewer(tab);
  // Still under way: the worker gives it up of itself only after 30 s.
  expect(Date.now() - since).toBeLessThan(20_000);
  await takeIt(tab);
  await expect(tab.locator("script[type=module]")).toHaveAttribute(
    "src",
    "/assets/index-newer.js",
    { timeout: 7000 },
  );
  await expect.poll(() => appStores(tab), SLOW).toHaveLength(1);
  await stop();
  try {
    await context.setOffline(true);
    await tab.getByRole("button", { name: "Back to Home" }).click();
    await tab.getByRole("link", { name: /Writing/ }).click();
    await expect(
      tab.getByRole("heading", { name: "Writing", exact: true }),
    ).toBeVisible();
  } finally {
    await context.close();
    await start();
  }
});

test("a learner who moves on after the tap is left alone until a safe screen", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  const old = await scriptOf(tab);
  await hangRecording(tab);
  await tab.goto("/");
  await publishNewer(tab);
  await mark(tab);
  instead = undefined;
  // The mock's screen is opened once before the tap, so that the way back to it
  // asks for no file: one asked for during the take over can fail, and the page
  // is then loaded again (the next test).
  await goWithin(tab, "/test/mock/mini");
  await expect(tab.getByText(/^Ready\./)).toBeVisible(SLOW);
  await goWithin(tab, "/");
  // Into a mock at once, before the new version can have taken over.
  await takeItAndGo(tab, "/test/mock/mini");
  await tab.getByRole("button", { name: "Begin Listening" }).click(SLOW);
  await expect(tab.getByText(/^第 \d+ \/ \d+ 题$/)).toBeVisible();
  await expect
    .poll(async () => (await workers(tab)).waiting, SLOW)
    .toBeUndefined();
  const choice = tab.locator("main button[aria-pressed]").first();
  await choice.click();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => keptMock(tab)).toMatch(/"answers":\{"/);
  await unreloaded(tab);
  expect(await scriptOf(tab)).toBe(old);

  await goWithin(tab, "/");
  await runs(tab, "/assets/index-newer.js");
  expect(await keptMock(tab)).toMatch(/"answers":\{"/);
  await context.close();
});

// The browser stops the old worker as the new one takes over, and a request on
// its way to it gets no answer. That is left to chance, so here the old version
// loses the file of a screen, which the server no longer has either.
test("a screen that misses its file at the take over is loaded again", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  await publishNewer(tab);
  const mocks = sectionsOf(V1).find((name) =>
    readFileSync(join(V1, "assets", name), "utf8").includes("Begin Listening"),
  );
  expect(mocks).toBeDefined();
  await tab.evaluate(
    async (path) => {
      for (const name of await caches.keys())
        await (await caches.open(name)).delete(path, { ignoreVary: true });
    },
    `/assets/${mocks ?? ""}`,
  );
  await takeItAndGo(tab, "/test/mock/mini");
  // Off the list of the notice, and loaded again all the same: at its address,
  // in the new version.
  await runs(tab, "/assets/index-newer.js");
  await expect(
    tab.getByRole("button", { name: "Begin Listening" }),
  ).toBeVisible(SLOW);
  expect(new URL(tab.url()).pathname).toBe("/test/mock/mini");
  await context.close();
});

test("a take over that cannot come yet is said, and empties no other tab's stores", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  const other = await context.newPage();
  await other.goto("/");
  await home(other);
  const before = await appStores(tab);
  // The switch-off worker waits while another tab is open.
  root = OFF;
  await update(tab);
  await mark(tab);
  await takeIt(tab);
  await expect(
    tab.getByText("Close the app and open it again to finish updating."),
  ).toBeVisible(SLOW);
  await unreloaded(tab);
  expect(await appStores(other)).toEqual(before);
  await settle(tab);
  await tab.getByRole("button", { name: "OK" }).click();
  await expect(tab.getByRole("heading", { level: 1 })).toBeFocused();
  await context.close();
});

test("a version that only waited is not kept in place of the one a tab is on", async () => {
  const context = await open(profile());
  const tab = await context.newPage();
  await tab.goto("/");
  await home(tab);
  await stored(tab);
  const other = await context.newPage();
  await other.goto("/");
  await home(other);
  // Two releases before anyone taps.
  await publishNewer(tab);
  root = V3;
  await update(tab);
  await expect.poll(() => appStores(tab), SLOW).toHaveLength(3);
  await expect
    .poll(() => workers(tab), SLOW)
    .toEqual({ installing: undefined, waiting: "installed" });
  await takeIt(tab);
  await runs(tab, "/assets/index-newest.js");
  expect(await appStores(tab)).toHaveLength(2);
  await vocabularyUnder(other);
  await context.close();
});
