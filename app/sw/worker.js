// The service worker: the app opens without a connection
// (docs/contracts/app.md, Offline start). The build puts VERSION, CLIPS, IMAGES,
// ENTRY, FILES, CLIP_LIMIT_MS, CLIP_TYPE, IMAGE_TYPE and UPDATE_MESSAGE above
// this code (sw/build.ts). It never stores or answers anything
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
    type: CLIP_TYPE,
  },
  { folder: "/images/", store: `images-${IMAGES}`, type: IMAGE_TYPE },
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
  // A page of the build other than the app's says which file it is.
  const named =
    isPage &&
    path.endsWith(".html") &&
    (await response.clone().text()).includes(
      `<meta name="file" content="${path}">`,
    );
  if (!response.ok || (isPage && path !== PAGE && !named))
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
  // A host may redirect a .html address, and a redirected answer cannot be
  // given to a navigation: a new one holds the same file.
  await cache.put(
    path,
    named ? new Response(response.body, response) : response,
  );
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

async function deleteOlder() {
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
}

// Runs once no page uses the version before, or as soon as the learner asks for
// this one (the message below). Another tab may then still be on an older
// version: while more than one is open, every store stays.
async function activate() {
  const open = await sw.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  if (open.length < 2) await deleteOlder();
  // The page of the very first visit: its later files come from here too.
  await sw.clients.claim();
}

// What this request is answered with from the store, or null to leave it alone.
/** @param {Request} request */
function storedPath(request) {
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== sw.location.origin)
    return null;
  // A tab left on an older version asks for files this one no longer has.
  if (request.mode !== "navigate")
    return !url.search &&
      (known.has(url.pathname) || url.pathname.startsWith("/assets/"))
      ? url.pathname
      : null;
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
  // Any store of this version holds the same files. A file it does not have is
  // an older version's, and has its content in its name.
  const from = known.has(path) ? STORE : "app-";
  for (const name of await caches.keys()) {
    if (!name.startsWith(from)) continue;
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

// A player asks for a part of a clip, and Safari insists on getting just that:
// the answer's status and headers, and which bytes of the file it holds.
/**
 * @param {number} size
 * @param {string} type
 * @param {string | null} range
 */
function span(size, type, range) {
  /** @type {Record<string, string>} */
  const headers = { "content-type": type, "accept-ranges": "bytes" };
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range ?? "") ?? [];
  let status = 200;
  let start = 0;
  let end = size - 1;
  if (from || to) {
    // "bytes=-500" is the last 500.
    start = from ? Number(from) : Math.max(0, size - Number(to));
    if (from && to) end = Math.min(Number(to), end);
    status = start > end ? 416 : 206;
    headers["content-range"] =
      status === 416 ? `bytes */${size}` : `bytes ${start}-${end}/${size}`;
  }
  headers["content-length"] = String(status === 416 ? 0 : end - start + 1);
  return { init: { status, headers }, start, end };
}

// The answer with a file that is all here.
/**
 * @param {ArrayBuffer} body
 * @param {string} type
 * @param {string | null} range
 */
function part(body, type, range) {
  const { init, start, end } = span(body.byteLength, type, range);
  if (init.status === 416) return new Response(null, init);
  return new Response(
    init.status === 206 ? body.slice(start, end + 1) : body,
    init,
  );
}

// Lets through the bytes from `start` to `end` of a file as they arrive.
/**
 * @param {number} start
 * @param {number} end
 */
function between(start, end) {
  let at = 0;
  return new TransformStream({
    /** @param {Uint8Array} chunk */
    transform(chunk, controller) {
      const from = Math.max(0, start - at);
      const to = Math.min(chunk.byteLength, end + 1 - at);
      if (to > from) controller.enqueue(chunk.subarray(from, to));
      at += chunk.byteLength;
      // Or a part would end only with the whole file.
      if (at > end) controller.terminate();
    },
  });
}

// The app's page, sent for a file the server lacks, is never kept as one.
/**
 * @param {Response} response
 * @param {(typeof KEPT)[number]} rule
 */
const isFile = (response, rule) =>
  response.status === 200 &&
  rule.type.test(response.headers.get("content-type") ?? "");

// The downloads under way, by path: whoever asks meanwhile shares one. Nothing
// reads these answers themselves, only copies of them.
/** @type {Map<string, Promise<Response>>} */
const coming = new Map();

/**
 * @param {Cache} cache
 * @param {string} path
 * @param {(typeof KEPT)[number]} rule
 * @param {Promise<Response>} download
 */
async function store(cache, path, rule, download) {
  try {
    const response = await download;
    if (!isFile(response, rule)) return;
    const type = response.headers.get("content-type") ?? "";
    // The whole of it, or this fails and nothing is kept.
    const body = await response.clone().arrayBuffer();
    // An empty answer is no file: kept, it would never be asked for again.
    if (body.byteLength > 0)
      await cache.put(
        path,
        new Response(body, { headers: { "content-type": type } }),
      );
  } catch {
    // No connection, or no room left: who asked has the answer, or its failure.
  } finally {
    coming.delete(path);
  }
}

/**
 * @param {Response} stored
 * @param {string | null} range
 */
const fromStore = async (stored, range) =>
  part(
    await stored.arrayBuffer(),
    stored.headers.get("content-type") ?? "",
    range,
  );

// The answer from a store of clips or pictures that is left for a tab on an
// older version (see activate), or undefined.
/**
 * @param {(typeof KEPT)[number]} rule
 * @param {string} path
 * @param {string | null} range
 */
async function fromOlder(rule, path, range) {
  const kind = rule.store.slice(0, rule.store.indexOf("-") + 1);
  for (const name of await caches.keys()) {
    if (name === rule.store || !name.startsWith(kind)) continue;
    const found = await caches.match(path, {
      cacheName: name,
      ignoreVary: true,
    });
    if (found) return fromStore(found, range);
  }
  return undefined;
}

// A clip or a picture is kept from its first use (docs/contracts/app.md,
// Recorded audio and Offline start): the whole of it, whichever part was asked
// for. One not yet kept is passed on as it arrives, so that a clip's first sound
// does not wait for its last byte.
/**
 * @param {FetchEvent} event
 * @param {(typeof KEPT)[number]} rule
 */
async function keep(event, rule) {
  const { pathname } = new URL(event.request.url);
  const range = event.request.headers.get("range");
  const cache = await caches.open(rule.store);
  const stored = await cache.match(pathname, { ignoreVary: true });
  if (stored) return fromStore(stored, range);
  let download = coming.get(pathname);
  if (!download) {
    // The page's own limit does not reach this fetch. Without one, a clip that
    // never answers keeps its connection, and says it is playing.
    download = fetch(pathname, {
      cache: "no-cache",
      signal: AbortSignal.timeout(CLIP_LIMIT_MS),
    });
    coming.set(pathname, download);
    // The worker stays until the file is kept, also if the player goes.
    event.waitUntil(store(cache, pathname, rule, download));
  }
  let response;
  try {
    response = await download;
  } catch (error) {
    const old = await fromOlder(rule, pathname, range);
    if (old) return old;
    throw error;
  }
  const copy = response.clone();
  if (!isFile(response, rule))
    return (await fromOlder(rule, pathname, range)) ?? copy;
  const type = response.headers.get("content-type") ?? "";
  const size = Number(response.headers.get("content-length"));
  // A part cannot be told before the size is: the whole file then.
  if (!size || response.headers.has("content-encoding") || !copy.body)
    return part(await copy.arrayBuffer(), type, range);
  const { init, start, end } = span(size, type, range);
  if (init.status === 416) return new Response(null, init);
  return new Response(copy.body.pipeThrough(between(start, end)), init);
}

sw.addEventListener("install", (event) => {
  event.waitUntil(install());
});
sw.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});
// Sent only by the learner's tap on Update (docs/contracts/app.md, A new
// version): the one place that may hurry this version.
sw.addEventListener("message", (event) => {
  if (event.data === UPDATE_MESSAGE) event.waitUntil(sw.skipWaiting());
});
sw.addEventListener("fetch", (event) => {
  const rule = keptBy(event.request);
  if (rule) {
    event.respondWith(keep(event, rule));
    return;
  }
  const path = storedPath(event.request);
  if (path !== null) event.respondWith(answer(event.request, path));
});
