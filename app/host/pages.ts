// The files Cloudflare Pages reads from the build (docs/contracts/app.md, What
// the host must send): the headers, robots.txt and the "not found" pages.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Plugin } from "vite";

// The folders whose missing files must be a real 404. A 404.html in the folder
// does that; one at the top would take the app's routes from it.
const NOT_FOUND = ["assets", "audio", "icons", "images", "licenses"];

const originOf = (address: string | undefined) =>
  address && URL.canParse(address) ? new URL(address).origin : undefined;

// What the app may load and reach: itself, Supabase, the server and, for a
// talk, ElevenLabs. Its SDK loads its audio worklet from a blob: address.
function policy(servers: (string | undefined)[]) {
  const reached = servers
    .map(originOf)
    .filter((origin) => origin !== undefined);
  return Object.entries({
    "default-src": ["'self'"],
    "script-src": ["'self'", "blob:"],
    "worker-src": ["'self'", "blob:"],
    // React writes style attributes.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "manifest-src": ["'self'"],
    "media-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...reached,
      "https://*.elevenlabs.io",
      "wss://*.elevenlabs.io",
    ],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "object-src": ["'none'"],
  })
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

// No Cache-Control for every address: Pages joins the rules that match one, and
// what it sends unasked has every other file checked again.
const headers = (servers: (string | undefined)[]) => `/*
  Content-Security-Policy: ${policy(servers)}
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: microphone=(self), camera=(), geolocation=()
  X-Robots-Tag: noindex, nofollow
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/sw.js
  Cache-Control: no-cache
`;

const NOT_FOUND_PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Not found</title>
<p>Not found</p>
</html>
`;

export function pagesFiles(env: Record<string, string>): Plugin {
  let outDir = "";
  return {
    name: "pages-files",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      // Cloudflare sets CF_PAGES. A build there without them would publish an
      // app that cannot sign anyone in or reach its server, or that names the
      // wrong company and asks no agreement.
      const missing = [
        "VITE_SUPABASE_URL",
        "VITE_SUPABASE_PUBLISHABLE_KEY",
        "VITE_API_URL",
        "VITE_SERVER_SLEEPS",
        "VITE_AI_PROVIDER",
        "VITE_SIGN_IN",
      ].filter((name) => !env[name]);
      if (process.env.CF_PAGES && missing.length > 0)
        throw new Error(`Set ${missing.join(", ")} in the Pages project.`);
    },
    writeBundle() {
      const write = (path: string, text: string) => {
        writeFileSync(join(outDir, path), text);
      };
      write("_headers", headers([env.VITE_SUPABASE_URL, env.VITE_API_URL]));
      write("robots.txt", "User-agent: *\nDisallow: /\n");
      for (const folder of NOT_FOUND) {
        mkdirSync(join(outDir, folder), { recursive: true });
        write(`${folder}/404.html`, NOT_FOUND_PAGE);
      }
    },
  };
}
