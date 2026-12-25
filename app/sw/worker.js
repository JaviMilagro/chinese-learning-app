// The service worker: the app opens without a connection
// (docs/contracts/app.md, Offline start). The build puts VERSION, ENTRY and FILES
// above this code (sw/build.ts). It never stores or answers anything of the learner's:
// only the build's own files.

// Each install fills a store of its own, named after its version, so that one
// that fails takes nothing from another of the same version.
const STORE = `app-${VERSION}-`;
// TypeScript reads `self` as any worker's (tsconfig.sw.json).
const sw = /** @type {ServiceWorkerGlobalScope} */ (
  /** @type {unknown} */ (self)
);
const PAGE = "/";
const known = new Set(FILES);

// A server answers a file it does not have with the app's page, and 200. That
// must never be kept as the file.
/**
 * @param {Cache} cache
 * @param {string} path
 */
async function download(cache, path) {
  // A file under assets/ has its content in its name, so a copy the browser
  // already has is the same file.
  const response = await fetch(path, {
    cache: path.startsWith("/assets/") ? "default" : "reload",
  });
  const isPage = response.headers.get("content-type")?.includes("text/html");
  if (!response.ok || (isPage && path !== PAGE))
    throw new Error(`${path} could not be stored`);
  // A wrong page, once stored, breaks the app even with a connection: one that
  // came from another address, that is not this build's (a notice of
  // maintenance), or that is a newer version's and would ask for other files.
  if (path === PAGE) {
    const html = await response.clone().text();
    if (response.redirected || !html.includes(`src="${ENTRY}"`))
      throw new Error("the page is not this build's");
    for (const [, asset = ""] of html.matchAll(
      /(?:src|href)="(\/assets\/[^"]+)"/g,
    ))
      if (!known.has(asset)) throw new Error("the page is of another version");
  }
  await cache.put(path, response);
}

async function install() {
  const name = STORE + crypto.randomUUID();
  const cache = await caches.open(name);
  try {
    await Promise.all(FILES.map((path) => download(cache, path)));
  } catch (error) {
    // All of it or none: the browser tries again at a later visit.
    await caches.delete(name);
    throw error;
  }
}

// Runs only once no page uses the version before: the browser keeps this one
// waiting until then, since nothing here asks it to hurry.
async function activate() {
  // Listed in the order they were made. Those after this version's full one
  // may be a newer version's, still being filled.
  const names = (await caches.keys()).filter((n) => n.startsWith("app-"));
  let own = 0;
  for (const [i, name] of names.entries())
    if (name.startsWith(STORE)) {
      const files = await (await caches.open(name)).keys();
      if (files.length === FILES.length) own = i;
    }
  for (const name of names.slice(0, own)) await caches.delete(name);
  // The page of the very first visit: its later files come from here too.
  await sw.clients.claim();
}

// What this request is answered with from the store, or null to leave it alone.
/** @param {Request} request */
function storedPath(request) {
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== sw.location.origin)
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

/**
 * @param {Request} request
 * @param {string} path
 */
async function answer(request, path) {
  // Any store of this version holds the same files.
  for (const name of await caches.keys()) {
    if (!name.startsWith(STORE)) continue;
    // Not caches.open, which would make a store deleted a moment ago again.
    // A module asks with an Origin header and the copy was asked without.
    const stored = await caches.match(path, {
      cacheName: name,
      ignoreVary: true,
    });
    if (stored) return stored;
  }
  return fetch(request);
}

sw.addEventListener("install", (event) => {
  event.waitUntil(install());
});
sw.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});
sw.addEventListener("fetch", (event) => {
  const path = storedPath(event.request);
  if (path !== null) event.respondWith(answer(event.request, path));
});
