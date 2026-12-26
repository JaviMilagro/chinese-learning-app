// The service worker: the app opens without a connection
// (docs/contracts/app.md, Offline start). The build puts VERSION, CLIPS, IMAGES,
// ENTRY, FILES and CLIP_LIMIT_MS above this code (sw/build.ts). It never stores or answers anything
// of the learner's: only the build's own files.

// Each install fills a store of its own, named after its version, so that one
// that fails takes nothing from another of the same version.
const STORE = `app-${VERSION}-`;
// TypeScript reads `self` as any worker's (tsconfig.sw.json).
const sw = /** @type {ServiceWorkerGlobalScope} */ (
  /** @type {unknown} */ (self)
);
const PAGE = "/";
// What is kept from its first use, by folder. A store's name changes only when a
// file of its folder does, so a new version keeps what was already used.
const KEPT = [
  {
    folder: "/audio/",
    store: `clips-${CLIPS}`,
    type: /^(audio|video|application\/octet)/,
  },
  { folder: "/images/", store: `images-${IMAGES}`, type: /^image\// },
];
const known = new Set(FILES);

// A server answers a file it does not have with the app's page, and 200. That
// must never be kept as the file.
/**
 * @param {Cache} cache
 * @param {string} path
 */
async function download(cache, path) {
  // A file under assets/ has its content in its name: the one an earlier version
  // stored, or the browser already has, is the same file.
  const hashed = path.startsWith("/assets/");
  const response =
    (hashed && (await caches.match(path, { ignoreVary: true }))) ||
    (await fetch(path, { cache: hashed ? "default" : "reload" }));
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

// Only a full store holds the page, which is stored last. One without it was left
// by an install that was cut short: the browser runs one install at a time, so
// nothing is filling it now.
async function deleteUnfinished() {
  for (const name of await caches.keys()) {
    const page = { cacheName: name, ignoreVary: true };
    if (name.startsWith("app-") && !(await caches.match(PAGE, page)))
      await caches.delete(name);
  }
}

async function install() {
  await deleteUnfinished();
  const name = STORE + crypto.randomUUID();
  const cache = await caches.open(name);
  try {
    const files = FILES.filter((path) => path !== PAGE);
    await Promise.all(files.map((path) => download(cache, path)));
    await download(cache, PAGE);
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
  // Only the worker in charge fills a store of clips or pictures, so another of
  // either is an old one.
  for (const name of await caches.keys())
    if (/^(clips|images)-/.test(name) && !KEPT.some((k) => k.store === name))
      await caches.delete(name);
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
  // Clips and pictures are files of their own, not pages of the app.
  return KEPT.some(({ folder }) => url.pathname.startsWith(folder))
    ? null
    : PAGE;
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

// Which folder's rule a request for a file falls under.
/** @param {Request} request */
const keptBy = (request) => {
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    request.mode === "navigate" ||
    url.origin !== sw.location.origin ||
    url.search
  )
    return undefined;
  return KEPT.find(({ folder }) => url.pathname.startsWith(folder));
};

// A player asks for a part of a clip, and Safari insists on getting just that.
/**
 * @param {ArrayBuffer} body
 * @param {string} type
 * @param {string | null} range
 */
function part(body, type, range) {
  const size = body.byteLength;
  /** @type {Record<string, string>} */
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

// A clip or a picture is kept from its first use (docs/contracts/app.md,
// Recorded audio and Offline start): the whole of it, whichever part was asked
// for.
/**
 * @param {Request} request
 * @param {(typeof KEPT)[number]} rule
 */
async function keep(request, rule) {
  const { pathname } = new URL(request.url);
  const cache = await caches.open(rule.store);
  let response = await cache.match(pathname, { ignoreVary: true });
  const stored = response !== undefined;
  // The page's own limit does not reach this fetch. Without one, a clip that
  // never answers keeps its connection, and says it is playing.
  response ??= await fetch(pathname, {
    cache: "no-cache",
    signal: AbortSignal.timeout(CLIP_LIMIT_MS),
  });
  const type = response.headers.get("content-type") ?? "";
  // The app's page, sent for a file the server lacks, is never kept as one.
  if (response.status !== 200 || !rule.type.test(type)) return response;
  const body = await response.arrayBuffer();
  // With no room left the file is still given. An empty answer is no file: kept,
  // it would never be asked for again.
  if (!stored && body.byteLength > 0)
    await cache
      .put(pathname, new Response(body, { headers: { "content-type": type } }))
      .catch(() => undefined);
  return part(body, type, request.headers.get("range"));
}

sw.addEventListener("install", (event) => {
  event.waitUntil(install());
});
sw.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});
sw.addEventListener("fetch", (event) => {
  const rule = keptBy(event.request);
  if (rule) {
    event.respondWith(keep(event.request, rule));
    return;
  }
  const path = storedPath(event.request);
  if (path !== null) event.respondWith(answer(event.request, path));
});
