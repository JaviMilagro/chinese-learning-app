// Test stand-in for Supabase at the network edge: it answers fetch, reads the
// user from each request's token and, like row-level security, only ever
// touches that user's rows. Used by tests only.

import "fake-indexeddb/auto";
import { locks } from "node:worker_threads";
import { vi } from "vitest";
import type { ProfileRow, ReviewRow, UpdateRow } from "./rows";
import type { Client } from "./supabase";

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

export async function signIn(client: Client, userId: string) {
  const { error } = await client.auth.setSession({
    access_token: tokenOf(userId),
    refresh_token: "refresh",
  });
  if (error) throw new Error(error.message);
}

export interface Call {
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
  const state: { down: boolean; refuse: string | null } = {
    down: false,
    refuse: null,
  };

  const itemsOf = (userId: string) => {
    const found = items.get(userId) ?? new Map<string, ReviewRow>();
    items.set(userId, found);
    return found;
  };
  const blank = {
    source: "level",
    saved_at: null,
    saved_at_level: null,
    snapshot: null,
  } as const;

  const rpc = (userId: string, fn: string, args: Record<string, unknown>) => {
    const rows = itemsOf(userId);
    const profile = profiles.get(userId);
    if (fn === "set_level" && profile) profile.hsk_level = Number(args.p_level);
    if (fn === "put_reviews")
      for (const update of args.p_items as UpdateRow[]) {
        const key = `${update.kind} ${update.item_key}`;
        const old = rows.get(key);
        // As put_reviews does, a review time is capped at the server's now.
        const now = new Date().toISOString();
        const last = update.last_reviewed_at;
        rows.set(key, {
          ...blank,
          ...old,
          ...update,
          last_reviewed_at: last && last > now ? now : last,
        });
      }
    if (fn === "save_items")
      for (const item of args.p_items as UpdateRow[]) {
        const kind = args.p_kind as ReviewRow["kind"];
        rows.set(`${kind} ${item.item_key}`, {
          kind,
          item_key: item.item_key,
          level: item.level,
          source: args.p_source as ReviewRow["source"],
          saved_at: "2026-03-01T00:00:00+00:00",
          saved_at_level: profile?.hsk_level ?? null,
          snapshot: null,
          started_at: null,
          reps: 0,
          interval_days: 0,
          ease: 2.5,
          lapses: 0,
          last_rating: null,
          last_reviewed_at: null,
          due_at: null,
        });
      }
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
    // "down" is the database only, so that a test can still sign people in.
    if (state.down && url.pathname.startsWith("/rest/"))
      throw new TypeError("Failed to fetch");
    const userId = subject(request);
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
    if (!fn) return Response.json(select(userId, url));
    if (state.refuse)
      return Response.json(
        { code: "P0001", message: state.refuse },
        { status: 400 },
      );
    rpc(userId, fn, body);
    return new Response(null, { status: 204 });
  };

  Object.defineProperty(navigator, "locks", {
    value: locks,
    configurable: true,
  });
  vi.stubEnv("VITE_SUPABASE_URL", "http://supabase.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) =>
    answer(new Request(input, init)),
  );

  return { profiles, items: itemsOf, calls, state };
}
