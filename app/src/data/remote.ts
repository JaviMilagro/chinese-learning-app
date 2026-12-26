// The requests to Supabase. Each one carries the token of the user it is for.

import type { Answer, Send, Stored, Write } from "./outbox";
import { outcomeOf } from "./outcome";
import {
  ITEM_COLUMNS,
  lostStates,
  PROFILE_COLUMNS,
  type Kind,
  type ProfileRow,
  type ReviewRow,
  type UpdateRow,
} from "./rows";
import { RETEST_COLUMNS, type ResultRow, type RetestRow } from "./results";
import { tokenFor, type Client } from "./supabase";

// PostgREST returns at most 1,000 rows at once.
const PAGE = 1000;
// How many results of each mode the device keeps, the newest.
const RESULTS = 100;
// Item keys go in the URL, so they are asked for in groups.
const KEYS = 50;

interface As {
  client: Client;
  userId: string;
  token: string;
  signal: AbortSignal;
}

export const bearer = (token: string) =>
  ["Authorization", `Bearer ${token}`] as const;

async function readProfile({ client, userId, token, signal }: As) {
  const { data, error } = await client
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .setHeader(...bearer(token))
    .abortSignal(signal)
    .maybeSingle<ProfileRow>();
  if (error) throw new Error(error.message);
  return data;
}

// All of the user's items, or those of one kind with the given keys.
async function readItems(
  { client, userId, token, signal }: As,
  only?: { kind: Kind; keys: string[] },
) {
  const rows: ReviewRow[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = client
      .from("review_items")
      .select(ITEM_COLUMNS)
      .eq("user_id", userId);
    if (only) query = query.eq("kind", only.kind).in("item_key", only.keys);
    const { data, error } = await query
      .order("kind")
      .order("item_key")
      .range(from, from + PAGE - 1)
      .setHeader(...bearer(token))
      .abortSignal(signal)
      .overrideTypes<ReviewRow[], { merge: false }>();
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

// The whole list, which a learner who misses a lot can grow past one page.
async function readRetests({ client, userId, token, signal }: As) {
  const rows: RetestRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from("retest_items")
      .select(RETEST_COLUMNS)
      .eq("user_id", userId)
      .order("added_at")
      .order("item_id")
      .range(from, from + PAGE - 1)
      .setHeader(...bearer(token))
      .abortSignal(signal)
      .overrideTypes<RetestRow[], { merge: false }>();
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

// By mode, so that many quizzes do not push out the last mock.
async function readResults({ client, userId, token, signal }: As) {
  const newest = async (mode: ResultRow["mode"]) => {
    const { data, error } = await client
      .from("test_results")
      // All of them: a database from before a column was added has no name
      // for it, and naming it would fail the whole read.
      .select("*")
      .eq("user_id", userId)
      .eq("mode", mode)
      .order("created_at", { ascending: false })
      .limit(RESULTS)
      .setHeader(...bearer(token))
      .abortSignal(signal)
      .overrideTypes<ResultRow[], { merge: false }>();
    if (error) throw new Error(error.message);
    return data;
  };
  return (await Promise.all([newest("quiz"), newest("mock")])).flat();
}

// The request that makes a write. The three to a table ask for their rows back,
// which tells the database's answer from another's (supabase.ts), and an insert
// leaves a row that is already there, so that it is safe to repeat.
function request(client: Client, userId: string, { fn, args }: Write) {
  if (fn === "add_retests")
    return client
      .from("retest_items")
      .upsert(args.p_items as object[], {
        onConflict: "user_id,item_id",
        ignoreDuplicates: true,
      })
      .select("item_id");
  if (fn === "clear_retest")
    return client
      .from("retest_items")
      .delete()
      .eq("user_id", userId)
      .eq("item_id", args.p_item_id as string)
      .select("item_id");
  if (fn === "save_quiz_result")
    return client
      .from("test_results")
      .upsert(args.p_result as object, {
        onConflict: "id",
        ignoreDuplicates: true,
      })
      .select("id");
  return client.rpc(fn, args);
}

// A quiz result without the questions asked, for a database from before it had
// a column for them (migration 0004).
function withoutAsked({ fn, args }: Write): Write | null {
  if (fn !== "save_quiz_result") return null;
  const { asked, ...result } = args.p_result as { asked?: string[] };
  return asked ? { fn, args: { p_result: result } } : null;
}

// What the server now holds for the rows a write touched.
async function storedBy({ fn, args }: Write, as: As): Promise<Stored> {
  if (fn === "set_level") return { profile: await readProfile(as) };
  if (fn === "add_retests" || fn === "clear_retest")
    return { retests: await readRetests(as) };
  if (fn === "save_quiz_result") return { results: await readResults(as) };
  const items = args.p_items as UpdateRow[];
  // save_items takes one kind for the whole batch.
  const kindOf = (item: UpdateRow) =>
    (args.p_kind as Kind | undefined) ?? item.kind;
  const rows: ReviewRow[] = [];
  for (const kind of new Set(items.map(kindOf))) {
    const keys = items
      .filter((item) => kindOf(item) === kind)
      .map((item) => item.item_key);
    for (let from = 0; from < keys.length; from += KEYS) {
      const group = { kind, keys: keys.slice(from, from + KEYS) };
      rows.push(...(await readItems(as, group)));
    }
  }
  return { rows };
}

// Sends one queued write, then reads back what was stored.
export const sender =
  (client: Client): Send =>
  async (write, { userId, signal }): Promise<Answer> => {
    const token = await tokenFor(client, userId);
    // Someone else is signed in, or nobody: the write waits for its own user.
    if (!token) return { outcome: "retry" };
    const send = (sent: Write) =>
      request(client, userId, sent)
        .setHeader(...bearer(token))
        .abortSignal(signal);
    let { error, status } = await send(write);
    // PostgREST's and Postgres' word for a column the table does not have.
    const older = ["PGRST204", "42703"].includes(error?.code ?? "")
      ? withoutAsked(write)
      : null;
    if (older) ({ error, status } = await send(older));
    const outcome = outcomeOf({ status, error });
    if (outcome === "refused")
      return { outcome, reason: error?.message ?? String(status) };
    if (outcome === "retry") return { outcome };
    const as = { client, userId, token, signal };
    const stored = await storedBy(write, as);
    const lost =
      write.fn === "put_reviews"
        ? lostStates(
            write.args.p_items as UpdateRow[],
            stored.rows as UpdateRow[],
          )
        : [];
    return { outcome, ...stored, lost };
  };

// Everything the user has on the server.
export async function readAll(
  client: Client,
  userId: string,
  signal: AbortSignal,
) {
  const token = await tokenFor(client, userId);
  if (!token) throw new Error("not signed in as this user");
  const as = { client, userId, token, signal };
  const [profile, rows, retests, results] = await Promise.all([
    readProfile(as),
    readItems(as),
    readRetests(as),
    readResults(as),
  ]);
  return { profile, rows, retests, results };
}
