// The build as the host serves it (docs/contracts/app.md, What the host must
// send), by scripts/pages.mjs, which stands in for Cloudflare Pages.

import { expect, test, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { builtApp } from "./built";
import { signedIn } from "./learner";

let address = "";
let folder = "";
let host: ChildProcess | undefined;

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(240_000);
  folder = await builtApp();
  const child = spawn(
    process.execPath,
    ["scripts/pages.mjs", "--no-build", "--folder", folder, "--port", "0"]
      // A free port for the stand-in server too: this build does not call it.
      .concat(["--api-port", "0"]),
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  host = child;
  address = await new Promise<string>((ready, failed) => {
    child.stdout.on("data", (said: Buffer) => {
      const found = /App: (\S+)/.exec(said.toString())?.[1];
      if (found) ready(found);
    });
    child.on("exit", () => {
      failed(new Error("the script stopped"));
    });
  });
});

test.afterAll(() => {
  host?.kill();
});

const first = (dir: string, end: string) => {
  const name = readdirSync(join(folder, dir)).find((one) => one.endsWith(end));
  if (!name) throw new Error(`no ${end} in ${dir}`);
  return `/${dir}/${name}`;
};

test("headers, routes, missing files and parts of a clip", async ({
  request,
}) => {
  const get = (path: string, headers?: Record<string, string>) =>
    request.get(`${address}${path}`, {
      maxRedirects: 0,
      ...(headers && { headers }),
    });

  // A broken address is refused, and the next one still answered.
  expect((await get("/%E0%A4%A")).status()).toBe(400);
  const page = await get("/vocabulary/saved");
  expect(page.status()).toBe(200);
  expect(await page.text()).toContain('<div id="root">');
  expect(page.headers()).toMatchObject({
    "referrer-policy": "no-referrer",
    "x-frame-options": "DENY",
    "x-robots-tag": "noindex, nofollow",
    "cache-control": "public, max-age=0, must-revalidate",
  });
  expect(page.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );

  expect((await get("/sw.js")).headers()["cache-control"]).toBe("no-cache");
  const script = await get(first("assets", ".js"));
  expect(script.headers()["cache-control"]).toBe(
    "public, max-age=31536000, immutable",
  );
  expect(script.headers()["content-type"]).toContain("javascript");

  for (const missing of [
    "/assets/index-gone.js",
    "/audio/gone.mp4",
    "/audio/hsk9/gone.mp4",
    "/images/writing/gone.webp",
    "/icons/gone.png",
    "/licenses/gone.txt",
  ]) {
    const answer = await get(missing);
    expect([missing, answer.status()]).toEqual([missing, 404]);
    expect(answer.headers()["cache-control"]).toBe("no-store");
  }

  // The home screen's files are themselves, not the app's page or a 404.
  for (const [path, type] of [
    ["/manifest.webmanifest", "application/manifest+json"],
    ["/icons/icon-192.png", "image/png"],
    ["/icons/maskable-512.png", "image/png"],
    ["/icons/apple-touch-icon.png", "image/png"],
  ] as const) {
    const answer = await get(path);
    expect([path, answer.status(), answer.headers()["content-type"]]).toEqual([
      path,
      200,
      type,
    ]);
  }

  expect(await (await get("/robots.txt")).text()).toBe(
    "User-agent: *\nDisallow: /\n",
  );
  expect(await (await get("/_headers")).text()).not.toContain(
    "frame-ancestors",
  );

  // An iPhone plays a clip only if it can ask for a part.
  const clips = readdirSync(join(folder, "audio"), {
    recursive: true,
    encoding: "utf8",
  });
  const clip = `/audio/${String(clips.find((one) => one.endsWith(".mp4"))).replaceAll("\\", "/")}`;
  const whole = await get(clip);
  expect(whole.headers()["content-type"]).toBe("video/mp4");
  const part = await get(clip, { range: "bytes=0-1" });
  expect(part.status()).toBe(206);
  // The Function's answers carry the headers themselves.
  for (const answer of [whole, part, await get("/audio/gone.mp4")])
    expect(answer.headers()).toMatchObject({
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "no-referrer",
      "x-frame-options": "DENY",
    });
  expect(part.headers()["content-range"]).toBe(
    `bytes 0-1/${String((await whole.body()).byteLength)}`,
  );
  expect((await part.body()).byteLength).toBe(2);
  // HEAD does not reach the Function, which alone cuts parts.
  const head = await request.head(`${address}${clip}`, {
    headers: { range: "bytes=0-1" },
  });
  expect(head.status()).toBe(200);
});

// What the policy stopped, as "directive address".
const stopped = (page: Page) =>
  page.evaluate(() => (window as unknown as { stopped: string[] }).stopped);

test("the policy lets the app, its workers and a talk's connections run, and nothing else", async ({
  page,
  context,
}) => {
  await signedIn(context);
  await context.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { stopped: seen });
    document.addEventListener("securitypolicyviolation", (event) => {
      seen.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  // No request leaves this computer.
  await context.route("https://*.elevenlabs.io/**", (route) =>
    route.fulfill({
      body: "",
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await page.routeWebSocket(/elevenlabs\.io/, () => undefined);

  for (const path of ["/", "/vocabulary", "/talk", "/profile"]) {
    await page.goto(`${address}${path}`);
    await expect(page.getByRole("heading").first()).toBeVisible();
    expect([path, await stopped(page)]).toEqual([path, []]);
  }
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));

  // The policy lets the browser have the manifest and an icon.
  const devtools = await context.newCDPSession(page);
  const manifest = await devtools.send("Page.getAppManifest");
  expect(manifest.errors).toEqual([]);
  expect(manifest.data).toContain('"Learn Chinese"');
  await page.evaluate(
    () =>
      new Promise((loaded, failed) => {
        const icon = new Image();
        icon.onload = loaded;
        icon.onerror = failed;
        icon.src = "/icons/icon-512.png";
      }),
  );
  expect(await stopped(page)).toEqual([]);

  // The host sends the notices' address on to the one without .html, and the
  // worker answers both with the notices, not with Home.
  for (const path of ["/licenses/packages.html", "/licenses/packages"]) {
    await page.goto(`${address}${path}`);
    await expect(
      page.getByRole("heading", { name: "Software licences" }),
    ).toBeVisible();
  }
  await page.goto(`${address}/`);

  // As the ElevenLabs SDK does for a voice connection.
  const done = await page.evaluate(async () => {
    const blob = (code: string) =>
      URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
    const audio = new AudioContext();
    await audio.audioWorklet.addModule(blob("// a worklet"));
    await audio.close();
    await new Promise((said, failed) => {
      const worker = new Worker(blob("postMessage(1)"));
      worker.onmessage = said;
      worker.onerror = failed;
    });
    await fetch("https://api.elevenlabs.io/v1/convai");
    await new Promise((open, failed) => {
      const socket = new WebSocket("wss://livekit.rtc.elevenlabs.io/rtc");
      socket.onopen = open;
      socket.onerror = failed;
    });
    // The microphone is the page's own to ask for.
    return (
      document as unknown as {
        featurePolicy: { allowsFeature: (name: string) => boolean };
      }
    ).featurePolicy.allowsFeature("microphone");
  });
  expect(done).toBe(true);
  expect(await stopped(page)).toEqual([]);

  await page.evaluate(() =>
    fetch("https://elsewhere.test/").catch(() => undefined),
  );
  await expect
    .poll(() => stopped(page))
    .toEqual(["connect-src https://elsewhere.test/"]);
});
