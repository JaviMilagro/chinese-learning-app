// Test stand-in for Supabase at the network edge: it answers fetch, reads the
// user from each request's token and, like row-level security, only ever
// touches that user's rows. Used by tests only.

import "fake-indexeddb/auto";
import { locks } from "node:worker_threads";
import { vi } from "vitest";
import type { ProfileRow, ReviewRow, UpdateRow } from "./rows";
import { SESSION_KEY, type Client } from "./supabase";

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

const tokenOf = (userId: string) =>
  [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({ sub: userId, exp: Math.floor(Date.now() / 1000) + 3600 }),
    "c2lnbmF0dXJl",
  ].join(".");

const subject = (request: Request) => {
  const [, payload = ""] = (request.headers.get("authorization") ?? "").split(
    ".",
  );
  const json = Buffer.from(payload, "base64url").toString();
  return (JSON.parse(json || "{}") as { sub?: string }).sub ?? "";
};

// What the device keeps once the access token has run out.
export function expireSession(userId: string) {
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      access_token: tokenOf(userId),
      refresh_token: `refresh:${userId}`,
      expires_at: Math.floor(Date.now() / 1000) - 60,
      expires_in: 3600,
      token_type: "bearer",
      user: { id: userId, aud: "authenticated" },
    }),
  );
}

export async function signIn(client: Client, userId: string) {
  const { error } = await client.auth.setSession({
    access_token: tokenOf(userId),
    refresh_token: "refresh",
  });
  if (error) throw new Error(error.message);
}

interface Call {
  // The user whose token the request carried.
  as: string;
  method: string;
  path: string;
  body: unknown;
}

export function fakeSupabase() {
  const profiles = new Map<string, ProfileRow>();
  const items = new Map<string, Map<string, ReviewRow>>();
  const calls: Call[] = [];
  // `down`: the database cannot be reached. `portal`: a Wi-Fi login page
  // answers in its place. `offline`: nothing answers, sign-in included.
  // `revoked`: the refresh token is no longer accepted.
  const state = {
    down: false,
    portal: false,
    offline: false,
    revoked: false,
  };

  const itemsOf = (userId: string) => {
    const found = items.get(userId) ?? new Map<string, ReviewRow>();
    items.set(userId, found);
    return found;
  };
  const blank: ReviewRow = {
    kind: "word",
    item_key: "",
    level: 1,
    source: "level",
    saved_at: null,
    saved_at_level: null,
    snapshot: null,
    started_at: null,
    reps: 0,
    interval_days: 0,
    ease: 2.5,
    lapses: 0,
    last_rating: null,
    last_reviewed_at: null,
    due_at: null,
  };
  const failure = (code: string, message: string, status = 400) =>
    Response.json({ code, message }, { status });
  const keyOf = (kind: string, key: string) => `${kind} ${key}`;

  // The functions of docs/contracts/schema.sql, as far as the app can tell.
  const setLevel = (userId: string, level: number) => {
    const profile = profiles.get(userId);
    if (level < 1 || level > 3) return failure("P0001", "level_not_available");
    if (!profile?.onboarded || level > (profile.highest_unlocked_level ?? 0))
      return failure("P0001", "level_locked");
    profile.hsk_level = level;
    return new Response(null, { status: 204 });
  };

  const putReviews = (userId: string, updates: UpdateRow[]) => {
    const rows = itemsOf(userId);
    const profile = profiles.get(userId);
    if (!profile?.onboarded) return failure("P0001", "not_onboarded");
    const highest = profile.highest_unlocked_level ?? 0;
    const keys = updates.map((u) => keyOf(u.kind, u.item_key));
    if (updates.some((u, i) => u.level > highest && !rows.has(keys[i] ?? "")))
      return failure("P0001", "level_locked");
    if (new Set(keys).size < keys.length)
      return failure("21000", "cannot affect row a second time", 500);
    // The row proposed has source "level", which needs a start even when the
    // item is already there (review_items_check4).
    if (updates.some((u) => !u.started_at))
      return failure("23514", "violates check constraint");
    let stored = 0;
    for (const update of updates) {
      const key = keyOf(update.kind, update.item_key);
      const old = rows.get(key);
      const now = new Date().toISOString();
      const last = update.last_reviewed_at;
      const capped = last && last > now ? now : last;
      const before = old?.last_reviewed_at;
      if (before && !(capped && Date.parse(capped) >= Date.parse(before)))
        continue;
      rows.set(key, {
        ...blank,
        ...old,
        ...update,
        level: old?.level ?? update.level,
        started_at: old?.started_at ?? update.started_at,
        last_reviewed_at: capped,
      });
      stored++;
    }
    return Response.json(stored);
  };

  const saveItems = (userId: string, args: Record<string, unknown>) => {
    const rows = itemsOf(userId);
    const level = profiles.get(userId)?.hsk_level;
    if (!level) return failure("P0001", "not_onboarded");
    const kind = args.p_kind as ReviewRow["kind"];
    let saved = 0;
    for (const item of args.p_items as ReviewRow[]) {
      const key = keyOf(kind, item.item_key);
      const old = rows.get(key);
      // An item already saved keeps its first save.
      if (old && old.source !== "level") continue;
      rows.set(key, {
        ...(old ?? {
          ...blank,
          kind,
          item_key: item.item_key,
          level: item.level,
        }),
        source: args.p_source as ReviewRow["source"],
        saved_at: "2026-03-01T00:00:00+00:00",
        saved_at_level: level,
        snapshot: item.snapshot ?? null,
      });
      saved++;
    }
    return Response.json(saved);
  };

  const rpc = (userId: string, fn: string, args: Record<string, unknown>) => {
    if (fn === "set_level") return setLevel(userId, Number(args.p_level));
    if (fn === "put_reviews")
      return putReviews(userId, args.p_items as UpdateRow[]);
    return saveItems(userId, args);
  };

  const select = (userId: string, url: URL) => {
    const wanted = (column: string) =>
      url.searchParams
        .get(column)
        ?.replace(/^in\.\((.*)\)$/, "$1")
        .replace(/^eq\./, "")
        .split(",")
        .map((v) => v.replace(/^"|"$/g, ""));
    if (url.pathname.endsWith("/profiles")) {
      const profile = profiles.get(userId);
      return wanted("id")?.includes(userId) && profile ? [profile] : [];
    }
    if (!wanted("user_id")?.includes(userId)) return [];
    const kinds = wanted("kind");
    const keys = wanted("item_key");
    const found = [...itemsOf(userId).values()]
      .filter((r) => !kinds || kinds.includes(r.kind))
      .filter((r) => !keys || keys.includes(r.item_key))
      .sort((a, b) =>
        `${a.kind} ${a.item_key}`.localeCompare(`${b.kind} ${b.item_key}`),
      );
    const from = Number(url.searchParams.get("offset") ?? 0);
    const size = Number(url.searchParams.get("limit") ?? 1000);
    return found.slice(from, from + Math.min(size, 1000));
  };

  const answer = async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (state.offline) throw new TypeError("Failed to fetch");
    // "down" is the database only, so that a test can still sign people in.
    if (state.down && url.pathname.startsWith("/rest/"))
      throw new TypeError("Failed to fetch");
    if (request.signal.aborted) throw new DOMException("aborted", "AbortError");
    if (state.portal && url.pathname.startsWith("/rest/"))
      return new Response("<html>Sign in to the Wi-Fi</html>", {
        headers: { "Content-Type": "text/html" },
      });
    const userId = subject(request);
    if (url.pathname === "/auth/v1/token") {
      if (state.revoked)
        return failure("refresh_token_not_found", "Invalid Refresh Token");
      const { refresh_token } = (await request.json()) as {
        refresh_token: string;
      };
      const user = refresh_token.replace(/^refresh:/, "");
      return Response.json({
        access_token: tokenOf(user),
        refresh_token,
        expires_in: 3600,
        token_type: "bearer",
        user: { id: user, aud: "authenticated" },
      });
    }
    if (url.pathname === "/auth/v1/logout")
      return new Response(null, { status: 204 });
    if (url.pathname === "/auth/v1/user")
      return Response.json({ id: userId, aud: "authenticated" });
    const text = await request.text();
    const body = JSON.parse(text || "null") as Record<string, unknown>;
    calls.push({
      as: userId,
      method: request.method,
      path: url.pathname,
      body,
    });
    const fn = url.pathname.split("/rpc/")[1];
    return fn ? rpc(userId, fn, body) : Response.json(select(userId, url));
  };

  Object.defineProperty(navigator, "locks", {
    value: locks,
    configurable: true,
  });
  vi.stubEnv("VITE_SUPABASE_URL", "https://supabase.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) =>
    answer(new Request(input, init)),
  );

  return { profiles, items: itemsOf, calls, state };
}
