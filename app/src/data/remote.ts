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
import { tokenFor, type Client } from "./supabase";

// PostgREST returns at most 1,000 rows at once.
const PAGE = 1000;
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

// What the server now holds for the rows a write touched.
async function storedBy({ fn, args }: Write, as: As): Promise<Stored> {
  if (fn === "set_level") return { profile: await readProfile(as) };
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
    const { error, status } = await client
      .rpc(write.fn, write.args)
      .setHeader(...bearer(token))
      .abortSignal(signal);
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
  const [profile, rows] = await Promise.all([readProfile(as), readItems(as)]);
  return { profile, rows };
}
