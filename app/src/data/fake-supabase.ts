// Test stand-in for Supabase at the network edge: it answers fetch, reads the
// user from each request's token and, like row-level security, only ever
// touches that user's rows. Used by tests only.

import "fake-indexeddb/auto";
import { createHash } from "node:crypto";
import { locks } from "node:worker_threads";
import { vi } from "vitest";
import {
  isBehind,
  mergedRow,
  type ProfileRow,
  type ReviewRow,
  type UpdateRow,
} from "./rows";
import type { MockRequest } from "../lib/api-types";
import type { ResultRow, RetestRow, SubmissionRow } from "./results";
import { SESSION_KEY, type Client } from "./supabase";

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

// What Supabase keeps about an account and writes into every session of it:
// how it signed in, and what the provider told (user_metadata).
const methods = new Map<string, string>();
const metadata = new Map<string, Record<string, unknown>>();

const tokenOf = (userId: string) =>
  [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({
      sub: userId,
      exp: Math.floor(Date.now() / 1000) + 3600,
      amr: [{ method: methods.get(userId) ?? "magiclink" }],
    }),
    "c2lnbmF0dXJl",
  ].join(".");

const subject = (request: Request) => {
  const [, payload = ""] = (request.headers.get("authorization") ?? "").split(
    ".",
  );
  const json = Buffer.from(payload, "base64url").toString();
  return (JSON.parse(json || "{}") as { sub?: string }).sub ?? "";
};

const userOf = (userId: string) => ({
  id: userId,
  aud: "authenticated",
  user_metadata: metadata.get(userId) ?? {},
});

const session = (userId: string) => ({
  access_token: tokenOf(userId),
  refresh_token: `refresh:${userId}`,
  expires_in: 3600,
  token_type: "bearer",
  user: userOf(userId),
});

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
      user: userOf(userId),
    }),
  );
}

export async function signIn(
  client: Client,
  userId: string,
  method: "oauth" | "magiclink" | "password" = "magiclink",
) {
  methods.set(userId, method);
  const { error } = await client.auth.setSession({
    access_token: tokenOf(userId),
    refresh_token: `refresh:${userId}`,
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
  const retests = new Map<string, Map<string, RetestRow>>();
  const results = new Map<string, Map<string, ResultRow>>();
  const submissions = new Map<string, Map<string, SubmissionRow>>();
  methods.clear();
  metadata.clear();
  const calls: Call[] = [];
  // Sign-in links asked for, with the address each brings the learner back to.
  const emails: {
    email: string;
    returnTo: string | null;
    challenge: string;
  }[] = [];
  // Tokens whose session the server was told to end.
  const ended: string[] = [];
  // Which sessions each sign-out asked the server to end.
  const scopes: (string | null)[] = [];
  // `down`: the database cannot be reached. `portal`: a Wi-Fi login page
  // answers in its place. `offline`: nothing answers, sign-in included.
  // `revoked`: the refresh token is no longer accepted.
  const state = {
    down: false,
    portal: false,
    offline: false,
    // Another request is marking: asking answers the row as it is, and so does
    // a look.
    marking: false,
    revoked: false,
    // Why a sign-in link is refused: a status and an error code.
    noLink: null as { status: number; code: string } | null,
    // The status with which the exchange of a code fails.
    noExchange: 0,
    // The error the backend answers every call with.
    apiError: null as { status: number; code: string } | null,
    // The server holds its answer to a sign-out, or to a link, until this ends.
    logoutHeld: null as Promise<void> | null,
    // Why the server does not give the user of a token.
    noUser: null as { status: number; code: string } | null,
    linkHeld: null as Promise<void> | null,
  };

  const ownIn = <T>(table: Map<string, Map<string, T>>, userId: string) => {
    const found = table.get(userId) ?? new Map<string, T>();
    table.set(userId, found);
    return found;
  };
  const itemsOf = (userId: string) => ownIn(items, userId);
  const retestsOf = (userId: string) => ownIn(retests, userId);
  const resultsOf = (userId: string) => ownIn(results, userId);
  // A test puts a mock's sentences here, keyed by result and item.
  const submissionsOf = (userId: string) => ownIn(submissions, userId);
  // When the database stores a row, one a minute, so that order is told.
  let minute = 0;
  const now = () =>
    new Date(Date.UTC(2026, 2, 1, 0, minute++))
      .toISOString()
      .replace(".000Z", "+00:00");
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
    right_dates: [],
    missed_date: null,
  };
  const failure = (code: string, message: string, status = 400) =>
    Response.json({ code, message }, { status });
  const keyOf = (kind: string, key: string) => `${kind} ${key}`;

  // The functions of supabase/migrations/, as far as the app can tell.
  const setLevel = (userId: string, level: number) => {
    const profile = profiles.get(userId);
    if (level < 1 || level > 3) return failure("P0001", "level_not_available");
    if (!profile?.onboarded || level > (profile.highest_unlocked_level ?? 0))
      return failure("P0001", "level_locked");
    profile.hsk_level = level;
    return new Response(null, { status: 204 });
  };

  // A time as the database writes it back.
  const written = (time: string | null) =>
    time && time.replace(/(\.000)?Z$/, "+00:00");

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
    // docs/srs.md, Right days: a date nobody is on yet is taken as tomorrow's.
    const latest = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const capped = (date: string) => (date > latest ? latest : date);
    for (const update of updates) {
      const key = keyOf(update.kind, update.item_key);
      const old = rows.get(key);
      const now = new Date().toISOString();
      const last = update.last_reviewed_at;
      const sent = {
        ...update,
        last_reviewed_at: written(last && last > now ? now : last),
        started_at: written(update.started_at),
        due_at: written(update.due_at),
        ...(update.right_dates && {
          right_dates: update.right_dates.map(capped),
        }),
        ...(update.missed_date && { missed_date: capped(update.missed_date) }),
      };
      const taken = !sent.days_only && !(old && isBehind(sent, old));
      const row = mergedRow(old, sent);
      if (!row) continue;
      delete row.based_on;
      delete row.days_only;
      rows.set(key, row);
      if (taken) stored++;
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

  const completeOnboarding = (userId: string, level: number) => {
    const profile = profiles.get(userId);
    if (level < 1 || level > 3) return failure("P0001", "level_not_available");
    if (!profile || profile.onboarded)
      return failure("P0001", "already_onboarded_or_no_profile");
    Object.assign(profile, {
      hsk_level: level,
      highest_unlocked_level: level,
      onboarded: true,
    });
    return new Response(null, { status: 204 });
  };

  // The client may write the name only, of its own row.
  const writeName = (
    userId: string,
    method: string,
    url: URL,
    body: Record<string, unknown>,
  ) => {
    const old = profiles.get(userId);
    const own =
      method === "PATCH"
        ? url.searchParams.get("id") === `eq.${userId}`
        : method === "POST" && body.id === userId;
    if (!own) return failure("42501", "row-level security", 403);
    const name = body.display_name;
    if (
      typeof name !== "string" ||
      name !== name.trim() ||
      Array.from(name).length < 1 ||
      Array.from(name).length > 40
    )
      return failure("23514", "violates check constraint");
    if (method === "PATCH" && !old) return Response.json([]);
    if (method === "POST" && old)
      return failure("23505", "duplicate key value", 409);
    profiles.set(userId, {
      hsk_level: null,
      highest_unlocked_level: null,
      onboarded: false,
      ...old,
      display_name: name,
    });
    // The row, as a select of its columns gives it.
    return Response.json([profiles.get(userId)], {
      status: method === "POST" ? 201 : 200,
    });
  };

  const rpc = (userId: string, fn: string, args: Record<string, unknown>) => {
    if (fn === "complete_onboarding")
      return completeOnboarding(userId, Number(args.p_level));
    if (fn === "set_level") return setLevel(userId, Number(args.p_level));
    if (fn === "put_reviews")
      return putReviews(userId, args.p_items as UpdateRow[]);
    return saveItems(userId, args);
  };

  // retest_items and test_results. An insert of a row that is there stops,
  // unless it asks to leave that row alone. All of one request get one time.
  const insert = <T>(
    table: Map<string, T>,
    rows: T[],
    keyIn: (row: T) => string,
    ignore: boolean,
  ) => {
    const added: T[] = [];
    for (const row of rows) {
      const key = keyIn(row);
      if (table.has(key)) {
        if (ignore) continue;
        return failure("23505", "duplicate key value", 409);
      }
      table.set(key, row);
      added.push(row);
    }
    return Response.json(added, { status: 201 });
  };

  const KEYS: Record<string, string> = {
    retest_items: "user_id,item_id",
    test_results: "id",
  };
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const levelOk = (level: number) => level >= 1 && level <= 7;
  const bytes = (value: unknown) =>
    Buffer.byteLength(JSON.stringify(value ?? null));

  const writeRows = (
    userId: string,
    request: Request,
    url: URL,
    body: unknown,
  ) => {
    const table = url.pathname.split("/").pop() ?? "";
    const ignore = !!request.headers
      .get("prefer")
      ?.includes("resolution=ignore-duplicates");
    // A delete has no body.
    const rows = (body === null ? [] : [body].flat()) as Record<
      string,
      unknown
    >[];
    if (rows.some((row) => "user_id" in row && row.user_id !== userId))
      return failure("42501", "row-level security", 403);
    if (table === "retest_items" && request.method === "DELETE") {
      const id = url.searchParams.get("item_id")?.replace(/^eq\./, "") ?? "";
      const own = url.searchParams.get("user_id") === `eq.${userId}`;
      const had = own && retestsOf(userId).delete(id);
      return Response.json(had ? [{ item_id: id }] : []);
    }
    if (request.method !== "POST") return failure("42501", "not allowed", 403);
    // The database has no constraint to go by for any other columns.
    const target = url.searchParams.get("on_conflict");
    if (target !== null && target !== KEYS[table])
      return failure("42P10", "no unique constraint matches ON CONFLICT");
    if (table === "retest_items") {
      const made = rows as unknown as RetestRow[];
      const long = (id: string) => id.length < 1 || id.length > 100;
      if (made.some((r) => long(r.item_id) || !levelOk(r.level)))
        return failure("23514", "violates check constraint");
      const added_at = now();
      return insert(
        retestsOf(userId),
        made.map((row) => ({ ...row, added_at })),
        (row) => row.item_id,
        ignore,
      );
    }
    // The client writes quiz results only.
    if (rows.some((row) => row.mode !== "quiz"))
      return failure("42501", "row-level security", 403);
    const made = rows as unknown as ResultRow[];
    if (made.some((r) => !UUID.test(r.id)))
      return failure("22P02", "invalid input syntax for type uuid");
    const broken = (r: ResultRow) =>
      !levelOk(r.level) ||
      r.total_items < 1 ||
      r.correct_items < 0 ||
      r.correct_items > r.total_items ||
      !r.skills ||
      bytes(r.missed) > 100_000 ||
      bytes(r.skills) > 500 ||
      bytes(r.asked) > 100_000;
    if (made.some(broken)) return failure("23514", "violates check constraint");
    const created_at = now();
    return insert(
      resultsOf(userId),
      made.map((row) => ({ ...row, created_at })),
      (row) => row.id,
      ignore,
    );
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
    const from = Number(url.searchParams.get("offset") ?? 0);
    const size = Number(url.searchParams.get("limit") ?? 1000);
    const page = <T>(all: T[]) => all.slice(from, from + Math.min(size, 1000));
    // In the order asked for, and in no other.
    const ordered = <T>(all: T[]) => {
      const by = url.searchParams.get("order")?.split(",") ?? [];
      return all.sort((a, b) => {
        for (const term of by) {
          const [column, way] = term.split(".") as [keyof T, string];
          const found = String(a[column]).localeCompare(String(b[column]));
          if (found) return way === "desc" ? -found : found;
        }
        return 0;
      });
    };
    if (url.pathname.endsWith("/retest_items"))
      return page(ordered([...retestsOf(userId).values()]));
    if (url.pathname.endsWith("/test_results"))
      return page(
        ordered(
          [...resultsOf(userId).values()].filter((r) =>
            wanted("mode")?.includes(r.mode),
          ),
        ),
      );
    if (url.pathname.endsWith("/writing_submissions"))
      return page(
        ordered(
          [...submissionsOf(userId).values()].filter(
            (row) =>
              wanted("test_result_id")?.includes(row.test_result_id) ?? true,
          ),
        ),
      );
    const kinds = wanted("kind");
    const keys = wanted("item_key");
    const found = [...itemsOf(userId).values()]
      .filter((r) => !kinds || kinds.includes(r.kind))
      .filter((r) => !keys || keys.includes(r.item_key))
      .sort((a, b) =>
        `${a.kind} ${a.item_key}`.localeCompare(`${b.kind} ${b.item_key}`),
      );
    return page(found);
  };

  // The backend's two mock routes, at https://api.test (server/app/routers/
  // mock.py), with no forms: nothing is scored, an answer longer than one
  // character is a sentence, and marking gives 200 points and a pass.
  const refuse = (status: number, code: string) =>
    Response.json({ error: { code, message: "no" } }, { status });
  const mock = async (userId: string, request: Request, path: string) => {
    const text = await request.text();
    const body = JSON.parse(text || "null") as MockRequest | null;
    calls.push({ as: userId, method: request.method, path, body });
    if (state.apiError)
      return refuse(state.apiError.status, state.apiError.code);
    const id = body?.id ?? path.split("/")[3] ?? "";
    const mine = resultsOf(userId);
    const taken = [...results].some(
      ([other, rows]) => other !== userId && rows.has(id),
    );
    if (body && (taken || mine.get(id)?.mode === "quiz"))
      return refuse(409, "conflict");
    if (body && !mine.has(id)) {
      const sentences = body.answers.filter(
        ({ answer }) => (answer?.length ?? 0) > 1,
      );
      for (const { itemId, answer } of sentences)
        submissionsOf(userId).set(`${id} ${itemId}`, {
          test_result_id: id,
          item_id: itemId,
          answer_text: answer ?? "",
          feedback: null,
        });
      mine.set(id, {
        id,
        mode: "mock",
        level: body.level,
        status: sentences.length ? "marking" : "final",
        created_at: now(),
        total_items: body.answers.length,
        correct_items: 0,
        missed: [],
        skills: null,
        asked: null,
        length: body.length,
        delivery: body.delivery,
        form_id: body.formId,
        sections: [],
        parts: [],
        total: sentences.length ? null : 0,
        passed: sentences.length ? null : false,
        band: null,
      });
    }
    const row = mine.get(id);
    if (!row) return refuse(404, "not_found");
    if (request.method === "GET")
      return state.marking || row.status === "final"
        ? Response.json(row)
        : refuse(503, "provider_unavailable");
    if (!body && !state.marking) {
      Object.assign(row, { status: "final", total: 200, passed: true });
      for (const sentence of submissionsOf(userId).values())
        if (sentence.test_result_id === id) sentence.feedback ??= {};
    }
    return Response.json(row);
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
    // The backend's public route, which the app wakes it with at its start.
    if (url.host === "api.test" && url.pathname === "/health")
      return Response.json({ ok: true, open: [] });
    const userId = subject(request);
    if (url.host === "api.test") return mock(userId, request, url.pathname);
    // The second step of PKCE. The stand-in's codes name their user and, after a
    // dot, the challenge their verifier has to match.
    if (url.searchParams.get("grant_type") === "pkce") {
      const sent = (await request.json()) as {
        auth_code: string;
        code_verifier: string;
      };
      if (state.noExchange)
        return failure("unexpected_failure", "no", state.noExchange);
      const [user = "", challenge] = sent.auth_code
        .replace(/^code-/, "")
        .split(".");
      const hashed = createHash("sha256")
        .update(sent.code_verifier)
        .digest("base64url");
      return !challenge || challenge === hashed
        ? Response.json(session(user))
        : failure("bad_code_verifier", "wrong code verifier");
    }
    if (url.pathname === "/auth/v1/token") {
      if (state.revoked)
        return failure("refresh_token_not_found", "Invalid Refresh Token");
      const { refresh_token } = (await request.json()) as {
        refresh_token: string;
      };
      return Response.json(session(refresh_token.replace(/^refresh:/, "")));
    }
    if (url.pathname === "/auth/v1/otp") {
      await state.linkHeld;
      if (state.noLink) {
        const { status, code } = state.noLink;
        return Response.json({ code, error_code: code, msg: code }, { status });
      }
      const sent = (await request.json()) as {
        email: string;
        code_challenge: string;
      };
      emails.push({
        email: sent.email,
        returnTo: url.searchParams.get("redirect_to"),
        challenge: sent.code_challenge,
      });
      return Response.json({});
    }
    if (url.pathname === "/auth/v1/logout") {
      await state.logoutHeld;
      ended.push(userId);
      scopes.push(url.searchParams.get("scope"));
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/auth/v1/user") {
      const refusal = state.noUser;
      return refusal
        ? Response.json(
            { code: refusal.status, error_code: refusal.code, msg: "no" },
            { status: refusal.status },
          )
        : Response.json(userOf(userId));
    }
    const text = await request.text();
    const body = JSON.parse(text || "null") as Record<string, unknown>;
    calls.push({
      as: userId,
      method: request.method,
      path: url.pathname,
      body,
    });
    const fn = url.pathname.split("/rpc/")[1];
    if (fn) return rpc(userId, fn, body);
    if (
      request.method !== "GET" &&
      /\/(retest_items|test_results)$/.test(url.pathname)
    )
      return writeRows(userId, request, url, body);
    // A table the client may not write, answered as if it could.
    if (request.method !== "GET" && !url.pathname.endsWith("/profiles"))
      return Response.json([]);
    if (request.method !== "GET")
      return writeName(userId, request.method, url, body);
    return Response.json(select(userId, url));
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

  return {
    profiles,
    items: itemsOf,
    retests: retestsOf,
    results: resultsOf,
    submissions: submissionsOf,
    metadata,
    calls,
    emails,
    ended,
    scopes,
    state,
  };
}
