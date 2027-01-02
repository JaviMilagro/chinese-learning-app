// Signing in and out, and what the server refused. Features call these and
// never Supabase itself.

import { useMemo, useState, useSyncExternalStore } from "react";
import type { MockRequest } from "../lib/api-types";
import { isVisible } from "../lib/profile";
import {
  currentClient,
  currentLearner,
  currentNoStorage,
  currentUnsaved,
  currentUserId,
  currentView,
  dismissUnsaved,
  forgetLearner,
  subscribeView,
} from "./learner";

export { dismissUnsaved };
import { bearer } from "./remote";
import { PROFILE_COLUMNS, type ProfileRow, type QueuedFn } from "./rows";
import { storedSession, storedUserId, tokenFor } from "./supabase";

// Onboarding and sign-in links are not queued, so a request that hangs is given
// up.
export const TIMEOUT_MS = 15_000;

// Where Google and the email link bring the learner back. They add a query, so
// the Supabase project's redirect list needs the entry <app address>/sign-in**.
const returnTo = () => `${location.origin}/sign-in`;

// The ways of signing in that are shown (docs/account.md §2.1). VITE_SIGN_IN
// names them, such as "password"; not set, or naming none, Google and the email
// link are.
export function signInWays() {
  const set = (import.meta.env.VITE_SIGN_IN as string | undefined) ?? "";
  const named = set.split(",").map((way) => way.trim().toLowerCase());
  const ways = {
    google: named.includes("google"),
    email: named.includes("email"),
    password: named.includes("password"),
  };
  return ways.google || ways.email || ways.password
    ? ways
    : { google: true, email: true, password: false };
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await currentClient().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: returnTo() },
  });
  if (error) throw error;
}

// Gives up on a request that hangs, for what cannot be cancelled.
async function within<T>(request: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<never>((_, reject) => {
    timer = setTimeout(reject, TIMEOUT_MS, new Error("no answer"));
  });
  try {
    return await Promise.race([request, tooLong]);
  } finally {
    clearTimeout(timer);
  }
}

// What became of a request for a link, for the screen to word.
export async function sendSignInLink(
  email: string,
): Promise<"sent" | "too-many" | "bad-address" | "not-invited" | "failed"> {
  try {
    const { error } = await within(
      currentClient().auth.signInWithOtp({
        email,
        options: { emailRedirectTo: returnTo() },
      }),
    );
    if (!error) return "sent";
    if (error.status === 429) return "too-many";
    // Sign-ups are off and this address was not added.
    if (error.code === "otp_disabled" || error.code === "signup_disabled")
      return "not-invited";
    return error.code === "email_address_invalid" ||
      error.code === "validation_failed"
      ? "bad-address"
      : "failed";
  } catch {
    return "failed";
  }
}

// What became of a try with a password, for the screen to word. "closed": the
// pair was right, but the address is not confirmed. A ban is answered before the
// password is looked at, so it reads as a wrong pair: else the words would tell
// that the address has an account.
export async function signInWithPassword(
  email: string,
  password: string,
): Promise<"in" | "wrong" | "closed" | "too-many" | "unreachable" | "failed"> {
  try {
    const { error } = await within(
      currentClient().auth.signInWithPassword({ email, password }),
    );
    if (!error) return "in";
    if (error.status === 429) return "too-many";
    if (error.code === "invalid_credentials" || error.code === "user_banned")
      return "wrong";
    if (error.code === "email_not_confirmed") return "closed";
    // A 500 is an answer: the server was reached.
    return error.name === "AuthRetryableFetchError" && error.status !== 500
      ? "unreachable"
      : "failed";
  } catch {
    return "unreachable";
  }
}

// The first of these words that shows something.
const firstVisible = (value: unknown, split: RegExp | null) => {
  if (typeof value !== "string") return "";
  const words = split ? value.trim().split(split) : [value.trim()];
  return words.find(isVisible) ?? "";
};

// How the session began (its token's `amr`), which app_metadata.provider does
// not tell: that names the account's first provider, and stays "google" when
// the learner of a linked account comes by email link.
function methodOf(token = ""): "google" | "email" | "password" {
  try {
    const payload = token.split(".")[1] ?? "";
    const { amr } = JSON.parse(
      atob(payload.replaceAll("-", "+").replaceAll("_", "/")),
    ) as { amr?: { method: string }[] };
    const began = amr?.map(({ method }) => method) ?? [];
    if (began.includes("oauth")) return "google";
    return began.includes("password") ? "password" : "email";
  } catch {
    return "email";
  }
}

function authUser() {
  const session = storedSession();
  const { given_name, full_name } = session?.user?.user_metadata ?? {};
  return {
    // Supabase's Google sign-in gives the full name only; an email link and a
    // password none.
    givenName: firstVisible(given_name, null) || firstVisible(full_name, /\s+/),
    method: methodOf(session?.access_token),
  };
}

// The signed-in user as sign-in knows them, also offline (docs/account.md §3.2
// and §3.4): a first name to suggest, or "", and how they signed in this time.
export function useAuthUser() {
  const [user] = useState(authUser);
  return user;
}

// The token of the learner signed in, for a request that is not queued. It
// throws "no connection" when theirs cannot be had now.
export async function learnerToken() {
  const client = currentClient();
  const userId = currentUserId();
  // An expired session is renewed first, which takes long with no connection.
  const token = userId === null ? null : await within(tokenFor(client, userId));
  if (userId === null || token === null)
    throw new Error(
      userId !== null && storedUserId() === userId
        ? "no connection"
        : "nobody is signed in",
    );
  return { client, userId, token };
}

// What a write to the learner's own rows needs, for the writes that are not
// queued.
async function connected() {
  const learner = currentLearner();
  const { client, userId, token } = await learnerToken();
  return { client, userId, learner: await learner, as: bearer(token) };
}

const limit = () => AbortSignal.timeout(TIMEOUT_MS);

// Creates the profile row, or renames it: the client may write nothing else.
// Answers the row as the server then holds it.
async function writeName(
  { client, userId, as }: Awaited<ReturnType<typeof connected>>,
  name: string,
): Promise<ProfileRow> {
  const rename = async () => {
    const { data } = await client
      .from("profiles")
      .update({ display_name: name })
      .eq("id", userId)
      .select(PROFILE_COLUMNS)
      .setHeader(...as)
      .abortSignal(limit())
      .overrideTypes<ProfileRow[], { merge: false }>()
      .throwOnError();
    return data[0];
  };
  const renamed = await rename();
  if (renamed) return renamed;
  const created = await client
    .from("profiles")
    .insert({ id: userId, display_name: name })
    .select(PROFILE_COLUMNS)
    .setHeader(...as)
    .abortSignal(limit())
    .overrideTypes<ProfileRow[], { merge: false }>();
  // Made a moment ago by another call: rename that one.
  const row =
    created.error?.code === "23505" ? await rename() : created.data?.[0];
  if (created.error && !row) throw created.error;
  if (!row) throw new Error("the name was not stored");
  return row;
}

// Stores a name that `validateDisplayName` (lib/profile) gave, and shows it. It
// needs a connection and is not queued; it throws when the name was not stored,
// and is safe to try again.
export async function saveName(name: string): Promise<void> {
  const to = await connected();
  await to.learner.keep(await writeName(to, name));
}

// Stores the name and the first level (supabase/migrations/0001_init.sql). It needs a
// connection and is not queued: nothing else can be written before it. Safe to
// try again after a failure at any step. Where it was done already with another
// level, the picked one is set if the database allows it; if not, nothing is kept
// yet and the level it stays at is given back, for the screen to say so.
export async function completeOnboarding(
  name: string,
  level: number,
): Promise<number | null> {
  const to = await connected();
  const { client, userId, learner, as } = to;
  const read = async () => {
    const { data } = await client
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", userId)
      .setHeader(...as)
      .abortSignal(limit())
      // The learner is waiting: say at once that it failed.
      .retry(false)
      .overrideTypes<ProfileRow[], { merge: false }>()
      .throwOnError();
    return data[0];
  };

  const alreadyDone = async (row: ProfileRow) => {
    let hsk_level = row.hsk_level;
    if (hsk_level !== level) {
      if (level > (row.highest_unlocked_level ?? 0)) return hsk_level;
      const { error } = await client
        .rpc("set_level", { p_level: level })
        .setHeader(...as)
        .abortSignal(limit());
      if (error) throw error;
      hsk_level = level;
    }
    await learner.keep({ ...row, hsk_level });
    return null;
  };

  // A screen left open may not know that it was done on another device. The
  // name stored then is not to be overwritten.
  const stored = await read();
  if (stored?.onboarded) return alreadyDone(stored);

  const named = await writeName(to, name);
  const { error } = await client
    .rpc("complete_onboarding", { p_level: level })
    .setHeader(...as)
    .abortSignal(limit());
  if (!error) {
    await learner.keep({
      ...named,
      hsk_level: level,
      highest_unlocked_level: level,
      onboarded: true,
    });
    return null;
  }
  // Done before, on another device or in a try whose answer was lost.
  if (!error.message.startsWith("already_onboarded")) throw error;
  const done = await read();
  return done ? alreadyDone(done) : null;
}

// docs/account.md, edge cases: why a link or Google sent the learner back
// without a session, read from the address they arrived at.
export function signInProblem(
  address: string,
): "expired" | "cancelled" | "uninvited" | "failed" | null {
  const { hash, search } = new URL(address);
  const params = new URLSearchParams(hash.slice(1) || search);
  if (params.get("error_code") === "otp_expired") return "expired";
  // Before "access_denied", which Supabase sends with it too.
  if (params.get("error_code") === "signup_disabled") return "uninvited";
  if (!params.get("error")) return null;
  return params.get("error") === "access_denied" ? "cancelled" : "failed";
}

// Whether the address carries a sign-in code that did not sign in: asked for in
// another browser, spent, or not exchanged because the server could not be
// reached.
export async function codeFailed(address: string): Promise<boolean> {
  if (!new URL(address).searchParams.has("code")) return false;
  await currentClient().auth.initialize();
  return storedUserId() === null;
}

// Whether a change could be saved neither on the device nor on the server.
export const useUnsaved = () =>
  useSyncExternalStore(subscribeView, currentUnsaved);

// Whether the browser refuses the app its storage.
export const useNoStorage = () =>
  useSyncExternalStore(subscribeView, currentNoStorage);

// How many changes signing out would lose: those not sent yet, and those the
// server refused that the learner has not dismissed.
export async function countUnsaved(): Promise<number> {
  const { outbox } = await currentLearner();
  const lists = await Promise.all([outbox.unsent(), outbox.refused()]);
  return lists[0].length + lists[1].length;
}

// Signs this device out, also with no connection, and removes what it kept for
// the learner. Ask `countUnsaved` first: those changes are lost.
export async function signOut(): Promise<void> {
  const client = currentClient();
  const token = storedSession()?.access_token;
  await forgetLearner();
  // Last, and allowed to fail or never answer: the server forgets the session.
  if (token)
    void client.auth.admin.signOut(token, "local").catch(() => undefined);
}

const CHANGES = {
  set_level: "level",
  put_reviews: "practice",
  save_items: "saved",
  add_retests: "saved",
  clear_retest: "saved",
  save_quiz_result: "practice",
  submit_mock: "mock",
} as const satisfies Record<QueuedFn, string>;

export function useRefused() {
  const { refused } = useSyncExternalStore(subscribeView, currentView);
  return useMemo(
    () =>
      refused.map(({ id, fn, args }) => ({
        id,
        change: CHANGES[fn as QueuedFn],
        // Which mock it was, for one of those.
        mock:
          fn === "submit_mock" ? (args.p_request as MockRequest) : undefined,
      })),
    [refused],
  );
}

// Only those named, so that one which has just arrived is kept until it has been
// seen. Answers how many are left.
export async function dismissRefused(ids: readonly number[]): Promise<number> {
  const { outbox } = await currentLearner();
  for (const id of ids) await outbox.dismiss(id);
  return (await outbox.refused()).length;
}
