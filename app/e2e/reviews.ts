// The learner's review rows at the stand-in project of learner.ts: put_reviews
// stores each row it is sent over the one it had, and a read gives them back.
// Used by tests only.
//
// Not modelled of the database (supabase/migrations/): it refuses a new item
// above the unlocked level and more than 2,000 at once; it keeps a stored row
// over one that started the item anew, was reviewed earlier or was computed from
// an older state (`based_on`); it caps a review time at its own clock; an
// update leaves the level, source and saved fields alone; and save_items is not
// answered here.

import type { BrowserContext } from "@playwright/test";

// While `offline`, the database is not reached: Playwright answers a routed
// request even when the page is offline, so the stand-in refuses those itself.
export async function keepReviews(context: BrowserContext) {
  const state = {
    offline: false,
    // By kind and item, as the database keys them.
    rows: new Map<string, Record<string, unknown>>(),
    // Every row the app sent, one sent twice included.
    sent: [] as Record<string, unknown>[],
  };
  await context.route("https://supabase.test/rest/v1/**", (route) => {
    if (state.offline) return route.abort("internetdisconnected");
    const request = route.request();
    const url = request.url();
    if (url.includes("/review_items"))
      return route.fulfill({ json: [...state.rows.values()] });
    if (!url.endsWith("/put_reviews")) return route.fallback();
    const sent = request.postDataJSON() as {
      p_items: { kind: string; item_key: string; based_on?: string }[];
    };
    for (const row of sent.p_items) {
      delete row.based_on;
      state.sent.push(row);
      state.rows.set(`${row.kind} ${row.item_key}`, {
        source: "level",
        saved_at: null,
        saved_at_level: null,
        snapshot: null,
        ...row,
      });
    }
    // The app takes only the database's own answer: how many rows it stored.
    return route.fulfill({ json: sent.p_items.length });
  });
  return state;
}

// How many writes wait on the device to be sent, for a page or the service
// worker to evaluate: the worker answers also while the page is busy.
export const countUnsent = async () => {
  const done = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(new Error("not read"));
      };
    });
  for (const { name = "" } of await indexedDB.databases()) {
    if (!name.startsWith("learner:")) continue;
    const database = await done(indexedDB.open(name));
    const queue = database.transaction("queue").objectStore("queue");
    const count = await done(queue.count());
    database.close();
    return count;
  }
  return 0;
};
