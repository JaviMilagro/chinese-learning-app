// The requests to Supabase. Each one carries the token of the user it is for.

import type { MockRequest } from "../lib/api-types";
import type { Answer, Send, Stored, Write } from "./outbox";
import { outcomeOf } from "./outcome";
import {
  lostStates,
  PROFILE_COLUMNS,
  type Kind,
  type ProfileRow,
  type ReviewRow,
  type UpdateRow,
} from "./rows";
import { ApiError, NoAnswer, request } from "./request";
import {
  RETEST_COLUMNS,
  type ResultRow,
  type RetestRow,
  type SubmissionRow,
} from "./results";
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
      // All of them: a database without the right days has no name for them,
      // and naming them would fail the whole read.
      .select("*")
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

// The Writing answers of every mock, or of one.
export async function readSubmissions(
  { client, userId, token, signal }: As,
  resultId?: string,
) {
  const rows: SubmissionRow[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = client
      .from("writing_submissions")
      .select("test_result_id,item_id,answer_text,feedback")
      .eq("user_id", userId);
    if (resultId) query = query.eq("test_result_id", resultId);
    const { data, error } = await query
      .order("test_result_id")
      .order("item_id")
      .range(from, from + PAGE - 1)
      .setHeader(...bearer(token))
      .abortSignal(signal)
      .overrideTypes<SubmissionRow[], { merge: false }>();
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

// The request that makes a write. The three to a table ask for their rows back,
// which tells the database's answer from another's (supabase.ts), and an insert
// leaves a row that is already there, so that it is safe to repeat.
function query(client: Client, userId: string, { fn, args }: Write) {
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

// What the server now holds for the rows a write touched.
async function storedBy({ fn, args }: Write, as: As): Promise<Stored> {
  if (fn === "set_level") return { profile: await readProfile(as) };
  if (fn === "add_retests" || fn === "clear_retest")
    return { retests: await readRetests(as) };
  if (fn === "save_quiz_result") return { results: await readResults(as) };
  // A passed mock unlocks a level.
  if (fn === "submit_mock") {
    const [profile, results, submissions] = await Promise.all([
      readProfile(as),
      readResults(as),
      readSubmissions(as),
    ]);
    return { profile, results, submissions };
  }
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

// The server's answers that no later try can change. Anything else may: an
// unknown paper is `not_found` while the server is behind the app.
const FINAL: readonly ApiError["code"][] = [
  "invalid",
  "conflict",
  "level_locked",
];

// A mock goes to the backend, which scores it: the same id on every try.
async function postMock(
  write: Write,
  token: string,
  signal: AbortSignal,
): Promise<Answer> {
  try {
    await request(
      "POST /mock/results",
      { body: write.args.p_request as MockRequest },
      () => token,
      () => signal,
    );
    return { outcome: "sent" };
  } catch (error) {
    if (error instanceof NoAnswer)
      return { outcome: "retry", unanswered: true };
    return error instanceof ApiError && FINAL.includes(error.code)
      ? { outcome: "refused", reason: error.code }
      : { outcome: "retry" };
  }
}

// Statuses that say nothing about the write: no connection, no sign-in, or a
// server or gateway that turns requests away.
const NOT_THE_WRITE = [0, 401, 429, 502, 503, 504];

async function writeRows(
  client: Client,
  write: Write,
  { userId, token, signal }: Omit<As, "client">,
): Promise<Answer> {
  const { error, status } = await query(client, userId, write)
    .setHeader(...bearer(token))
    .abortSignal(signal);
  const outcome = outcomeOf({ status, error });
  if (outcome === "refused")
    return { outcome, reason: error?.message ?? String(status) };
  // A send that was given up has its answer from the outbox.
  if (outcome === "retry" && !signal.aborted && NOT_THE_WRITE.includes(status))
    return { outcome, unanswered: true };
  return { outcome };
}

// Sends one queued write, then reads back what was stored.
export const sender =
  (client: Client): Send =>
  async (write, { userId, signal }): Promise<Answer> => {
    const token = await tokenFor(client, userId);
    // Someone else is signed in, or nobody: the write waits for its own user.
    if (!token) return { outcome: "retry", unanswered: true };
    const answer =
      write.fn === "submit_mock"
        ? await postMock(write, token, signal)
        : await writeRows(client, write, { userId, token, signal });
    if (answer.outcome !== "sent") return answer;
    const as = { client, userId, token, signal };
    const stored = await storedBy(write, as);
    const lost =
      write.fn === "put_reviews"
        ? lostStates(
            write.args.p_items as UpdateRow[],
            stored.rows as UpdateRow[],
          )
        : [];
    return { outcome: "sent", ...stored, lost };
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
  const [profile, rows, retests, results, submissions] = await Promise.all([
    readProfile(as),
    readItems(as),
    readRetests(as),
    readResults(as),
    readSubmissions(as),
  ]);
  return { profile, rows, retests, results, submissions };
}
