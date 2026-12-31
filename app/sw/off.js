// Turns the service worker off (docs/contracts/app.md, Offline start). Not part
// of the build: published as sw.js, it takes the place of worker.js, deletes
// what that one stored and removes itself. It answers no request, and it leaves
// the learner's own data (IndexedDB, localStorage) alone.

// TypeScript reads `self` as any worker's (tsconfig.sw.json).
const sw = /** @type {ServiceWorkerGlobalScope} */ (
  /** @type {unknown} */ (self)
);

async function remove() {
  for (const name of await caches.keys()) await caches.delete(name);
  await sw.registration.unregister();
}

async function hurry() {
  const open = await sw.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  if (open.length < 2) await sw.skipWaiting();
}

// The app takes this worker for a new version and offers Update: the tap turns
// it off at once. With another tab open it waits, so that the stores that tab
// runs from stay until the last one is closed. "update" is UPDATE_MESSAGE of
// src/lib/config.ts.
sw.addEventListener("message", (event) => {
  if (event.data === "update") event.waitUntil(hurry());
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(remove());
});
