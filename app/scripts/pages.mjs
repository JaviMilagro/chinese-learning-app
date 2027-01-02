// Tries the published app on this computer (docs/publishing.md, Try it here):
// builds it, serves it with the headers, routes, redirects and 404s of
// Cloudflare Pages, and runs a stand-in server that sleeps. Pages' own local
// tool does not run on every computer.
//
//   npm run pages                    app on 8788, a server that wakes in 75 s
//   npm run pages -- --no-build --seconds 5 --host-page
//
// --folder serves another build, and --port 0 takes a free port.

import { execSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { onRequestGet } from "../functions/audio/[[path]].js";

const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile();

// _headers: each address line, then "Name: value" lines under it.
function headerRules(folder) {
  const rules = [];
  for (const line of readFileSync(join(folder, "_headers"), "utf8").split("\n"))
    if (/^\S/.test(line)) {
      const pattern = line.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&");
      rules.push({
        matches: new RegExp(`^${pattern.replaceAll("*", ".*")}$`),
        headers: [],
      });
    } else if (line.trim()) {
      const colon = line.indexOf(":");
      rules
        .at(-1)
        .headers.push([
          line.slice(0, colon).trim(),
          line.slice(colon + 1).trim(),
        ]);
    }
  return rules;
}

// What Pages answers an address with: a status and a file, or where to go.
function found(folder, pathname) {
  const at = (path) => {
    const file = resolve(folder, `.${path}`);
    return file.startsWith(resolve(folder) + sep) && file;
  };
  const has = (path) => at(path) && isFile(at(path));
  if (pathname !== "/_headers") {
    if (pathname.endsWith(".html") && has(pathname))
      return { to: pathname.replace(/(index)?\.html$/, "") };
    if (pathname.endsWith("/") && has(`${pathname}index.html`))
      return { status: 200, file: at(`${pathname}index.html`) };
    if (has(pathname)) return { status: 200, file: at(pathname) };
    if (has(`${pathname}.html`))
      return { status: 200, file: at(`${pathname}.html`) };
  }
  // The nearest 404.html above it; with none at the top, the app's page.
  const parts = pathname.split("/").slice(1, -1);
  for (; parts.length > 0; parts.pop()) {
    const page = `/${parts.join("/")}/404.html`;
    if (has(page)) return { status: 404, file: at(page) };
  }
  return { status: 200, file: at("/index.html") };
}

function asset(folder, rules, url) {
  const { pathname, search } = new URL(url);
  const path = decodeURIComponent(pathname);
  const { status, file, to } = found(folder, path);
  if (to !== undefined)
    return new Response(null, {
      status: 308,
      headers: { location: encodeURI(to) + search },
    });
  const headers = new Headers({
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    "cache-control": "public, max-age=0, must-revalidate",
    "access-control-allow-origin": "*",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-content-type-options": "nosniff",
  });
  // The first rule to name a header replaces it, the next ones add to it.
  const set = new Set();
  for (const rule of rules.filter(({ matches }) => matches.test(pathname)))
    for (const [name, value] of rule.headers) {
      const key = name.toLowerCase();
      if (set.has(key)) headers.append(key, value);
      else headers.set(key, value);
      set.add(key);
    }
  if (status === 404) headers.set("cache-control", "no-store");
  const body = readFileSync(file);
  headers.set("content-length", String(body.byteLength));
  return new Response(body, { status, headers });
}

const listening = (server, port) =>
  new Promise((done) => {
    server.listen(port, "localhost", () => {
      done(server);
    });
  });

// Serves the build of `folder` as Pages would, its Function for /audio/ too.
export function servePages(folder, port = 0) {
  const rules = headerRules(folder);
  const served = (applied) => ({
    fetch: (request) => Promise.resolve(asset(folder, applied, request.url)),
  });
  const assets = served(rules);
  const unruled = served([]);
  const answer = async ({ method, url, headers }) => {
    if (method !== "GET" && method !== "HEAD")
      return new Response(null, { status: 405 });
    let request, path;
    try {
      request = new Request(`http://localhost${url}`, { headers });
      path = decodeURIComponent(new URL(request.url).pathname);
    } catch {
      return new Response(null, { status: 400 });
    }
    // _headers does not reach what a Function answers.
    // Pages runs a Function that exports onRequestGet for GET alone.
    return method === "GET" && path.startsWith("/audio/")
      ? onRequestGet({ request, env: { ASSETS: unruled } })
      : assets.fetch(request);
  };
  const server = createServer((incoming, outgoing) => {
    void answer(incoming).then(async (response) => {
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      const body = Buffer.from(await response.arrayBuffer());
      outgoing.end(incoming.method === "HEAD" ? undefined : body);
    });
  });
  return listening(server, port);
}

const HOST_PAGE = "<!doctype html><title>Waking</title><p>Please wait.</p>";

// A server as on Render's free plan: the first request wakes it, which takes
// `seconds`. Meanwhile a request is held, or answered with the host's own page.
// Awake, it says every section is open, and does nothing else.
export function sleepingServer({ port = 0, seconds = 75, hostPage = false }) {
  let awake;
  const server = createServer((request, response) => {
    awake ??= Date.now() + seconds * 1000;
    const wait = awake - Date.now();
    console.log(`${request.method} ${request.url} ${wait > 0 ? "asleep" : ""}`);
    const cors = {
      "access-control-allow-origin": request.headers.origin ?? "*",
      "access-control-allow-headers": "authorization, content-type",
      "access-control-allow-methods": "GET, POST, DELETE",
    };
    const send = (status, body) => {
      response.writeHead(status, {
        ...cors,
        "content-type": "application/json",
      });
      response.end(body && JSON.stringify(body));
    };
    if (hostPage && wait > 0) {
      response.writeHead(503, { "content-type": "text/html" });
      response.end(HOST_PAGE);
      return;
    }
    setTimeout(
      () => {
        if (request.method === "OPTIONS") send(204);
        else if (request.url === "/health")
          send(200, { ok: true, open: ["talk", "speaking", "marking"] });
        else
          send(503, {
            error: {
              code: "provider_unavailable",
              message: "This is the stand-in server.",
            },
          });
      },
      Math.max(0, wait),
    );
  });
  return listening(server, port);
}

async function main() {
  const { values } = parseArgs({
    options: {
      "no-build": { type: "boolean", default: false },
      folder: { type: "string" },
      port: { type: "string", default: "8788" },
      "api-port": { type: "string", default: "8789" },
      seconds: { type: "string", default: "75" },
      "host-page": { type: "boolean", default: false },
    },
  });
  const api = `http://localhost:${values["api-port"]}`;
  const app = fileURLToPath(new URL("..", import.meta.url));
  if (!values["no-build"]) {
    const { loadEnv } = await import("vite");
    const env = loadEnv("production", app, "VITE_");
    execSync("npx vite build", {
      cwd: app,
      stdio: "inherit",
      env: {
        ...process.env,
        // Without app/.env, a stand-in project that nothing can sign in to.
        VITE_SUPABASE_URL: env.VITE_SUPABASE_URL ?? "https://supabase.test",
        VITE_SUPABASE_PUBLISHABLE_KEY:
          env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_test",
        VITE_API_URL: api,
        VITE_SERVER_SLEEPS: "true",
      },
    });
  }
  const folder = values.folder ?? join(app, "dist");
  const pages = await servePages(folder, Number(values.port));
  await sleepingServer({
    port: Number(values["api-port"]),
    seconds: Number(values.seconds),
    hostPage: values["host-page"],
  });
  console.log(`App: http://localhost:${pages.address().port}  Server: ${api}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
