// The learner's review rows, kept as the database would, at the stand-in
// project of learner.ts. Used by tests only.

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
