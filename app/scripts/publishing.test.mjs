// @vitest-environment node
// docs/contracts/app.md, What the host must send, and docs/publishing.md: what
// no browser test can see.

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { onRequestGet } from "../functions/audio/[[path]].js";
import { pagesFiles } from "../host/pages.ts";

const SETTINGS = {
  VITE_SUPABASE_URL: "https://project.test/",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  VITE_API_URL: "https://server.test",
  VITE_SERVER_SLEEPS: "true",
  VITE_AI_PROVIDER: "deepseek",
  VITE_SIGN_IN: "password",
};

let folder = "";
const build = (env) => {
  folder = mkdtempSync(join(tmpdir(), "pages-"));
  const plugin = pagesFiles(env);
  plugin.configResolved({ root: folder, build: { outDir: "." } });
  return plugin;
};
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

test("the whole set of headers is written", () => {
  build(SETTINGS).writeBundle();
  expect(readFileSync(join(folder, "_headers"), "utf8")).toBe(`/*
  Content-Security-Policy: default-src 'self'; script-src 'self' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self'; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://project.test https://server.test https://*.elevenlabs.io wss://*.elevenlabs.io; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: microphone=(self), camera=(), geolocation=()
  X-Robots-Tag: noindex, nofollow
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/sw.js
  Cache-Control: no-cache
`);
});

test.each(Object.keys(SETTINGS))(
  "a build on Pages without %s fails",
  (name) => {
    vi.stubEnv("CF_PAGES", "1");
    expect(() => build({ ...SETTINGS, [name]: "" })).toThrow(name);
  },
);

test("a build on Pages with every setting goes on", () => {
  vi.stubEnv("CF_PAGES", "1");
  expect(() => build(SETTINGS)).not.toThrow();
});

// The Function, over files of which only /audio/a.mp4 is there.
async function asked(path, headers) {
  const reached = [];
  const answer = await onRequestGet({
    request: new Request(`https://app.test${path}`, { headers }),
    env: {
      ASSETS: {
        fetch: (request) => {
          reached.push(request);
          return Promise.resolve(
            path === "/audio/a.mp4"
              ? new Response("0123", {
                  headers: { "content-type": "video/mp4" },
                })
              : new Response("Not found", { status: 404 }),
          );
        },
      },
    },
  });
  return { answer, reached };
}

test("a part of a missing clip is the 404, not a part of its page", async () => {
  const { answer } = await asked("/audio/gone.mp4", { range: "bytes=0-1" });
  expect(answer.status).toBe(404);
  expect(await answer.text()).toBe("Not found");
});

// "Not changed" would leave nothing to cut.
test("a part is cut from the whole file, whatever the browser holds", async () => {
  const { answer, reached } = await asked("/audio/a.mp4", {
    range: "bytes=1-2",
    "if-none-match": '"tag"',
    "if-modified-since": "Fri, 01 Jan 2027 00:00:00 GMT",
  });
  expect([...reached[0].headers.keys()]).toEqual([]);
  expect([answer.status, await answer.text()]).toEqual([206, "12"]);
});
