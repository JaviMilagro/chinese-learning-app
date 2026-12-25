// The service worker: the app opens without a connection
// (docs/contracts/app.md, Offline start). The build puts VERSION, CLIPS and FILES
// above this code (sw/build.ts). It never stores or answers anything of the
// learner's: only the build's own files.

const CACHE = `app-${VERSION}`;
const PAGE = "/";
// Changes only when a clip does, so a new version keeps the clips already heard.
const CLIPS_CACHE = `clips-${CLIPS}`;
const known = new Set(FILES);

// A server answers a file it does not have with the app's page, and 200. That
// must never be kept as the file.
async function download(cache, path) {
  // A file under assets/ has its content in its name, so a copy the browser
  // already has is the same file.
  const response = await fetch(path, {
    cache: path.startsWith("/assets/") ? "default" : "reload",
  });
  const isPage = response.headers.get("content-type")?.includes("text/html");
  if (!response.ok || (isPage && path !== PAGE))
    throw new Error(`${path} could not be stored`);
  // The page of a newer version than these files would ask for others.
  if (path === PAGE) {
    const html = await response.clone().text();
    for (const [, asset] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g))
      if (!known.has(asset)) throw new Error("the page is of another version");
  }
  await cache.put(path, response);
}

async function install() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(FILES.map((path) => download(cache, path)));
  } catch (error) {
    // All of it or none: the browser tries again at a later visit.
    await caches.delete(CACHE);
    throw error;
  }
}

// Runs only once no page uses the version before: the browser keeps this one
// waiting until then, since nothing here asks it to hurry.
async function activate() {
  for (const name of await caches.keys())
    if (/^(app|clips)-/.test(name) && name !== CACHE && name !== CLIPS_CACHE)
      await caches.delete(name);
  // The page of the very first visit: its later files come from here too.
  await self.clients.claim();
}

// What this request is answered with from the store, or null to leave it alone.
function storedPath(request) {
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin)
    return null;
  if (request.mode !== "navigate")
    return known.has(url.pathname) && !url.search ? url.pathname : null;
  // A sign-in link, or what a provider sends back, goes to the server as it is.
  if (url.pathname === "/sign-in" && url.search) return null;
  if (url.searchParams.has("code") || url.searchParams.has("error"))
    return null;
  if (known.has(url.pathname)) return url.pathname;
  // Clips are files of their own, not pages of the app.
  return url.pathname.startsWith("/audio/") ? null : PAGE;
}

async function answer(request, path) {
  const cache = await caches.open(CACHE);
  // A module asks with an Origin header and the stored copy was asked without.
  const stored = await cache.match(path, { ignoreVary: true });
  return stored ?? fetch(request);
}

const isClip = (request) => {
  const url = new URL(request.url);
  return (
    request.method === "GET" &&
    request.mode !== "navigate" &&
    url.origin === self.location.origin &&
    url.pathname.startsWith("/audio/") &&
    !url.search
  );
};

// A player asks for a part of a clip, and Safari insists on getting just that.
function part(body, type, range) {
  const size = body.byteLength;
  const headers = { "content-type": type, "accept-ranges": "bytes" };
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range ?? "") ?? [];
  if (!from && !to) return new Response(body, { headers });
  // "bytes=-500" is the last 500.
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  headers["content-range"] =
    start > end ? `bytes */${size}` : `bytes ${start}-${end}/${size}`;
  return start > end
    ? new Response(null, { status: 416, headers })
    : new Response(body.slice(start, end + 1), { status: 206, headers });
}

// A recorded clip is kept from its first use (docs/contracts/app.md, Recorded
// audio): the whole of it, whichever part was asked for.
async function clip(request) {
  const { pathname } = new URL(request.url);
  const cache = await caches.open(CLIPS_CACHE);
  let response = await cache.match(pathname, { ignoreVary: true });
  const stored = response !== undefined;
  response ??= await fetch(pathname, { cache: "no-cache" });
  const type = response.headers.get("content-type") ?? "";
  // The app's page, sent for a clip the server lacks, is never kept as one.
  if (
    response.status !== 200 ||
    !/^(audio|video|application\/octet)/.test(type)
  )
    return response;
  const body = await response.arrayBuffer();
  // With no room left the clip still plays.
  if (!stored)
    await cache
      .put(pathname, new Response(body, { headers: { "content-type": type } }))
      .catch(() => undefined);
  return part(body, type, request.headers.get("range"));
}

self.addEventListener("install", (event) => {
  event.waitUntil(install());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});
self.addEventListener("fetch", (event) => {
  if (isClip(event.request)) {
    event.respondWith(clip(event.request));
    return;
  }
  const path = storedPath(event.request);
  if (path !== null) event.respondWith(answer(event.request, path));
});
