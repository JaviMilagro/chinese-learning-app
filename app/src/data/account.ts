// Signing in and out, and what the server refused. Features call these and
// never Supabase itself.

import { useMemo, useSyncExternalStore } from "react";
import {
  currentClient,
  currentLearner,
  currentUserId,
  currentView,
  forgetLearner,
  subscribeView,
} from "./learner";
import { bearer } from "./remote";
import type { QueuedFn } from "./rows";
import { storedSession, storedUserId, tokenFor } from "./supabase";

// Onboarding and sign-in links are not queued, so a request that hangs is given
// up.
export const TIMEOUT_MS = 15_000;

// Where Google and the email link bring the learner back. They add a query, so
// the Supabase project's redirect list needs the entry <app address>/sign-in**.
const returnTo = () => `${location.origin}/sign-in`;

export async function signInWithGoogle(): Promise<void> {
  const { error } = await currentClient().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: returnTo() },
  });
  if (error) throw error;
}

// What became of a request for a link, for the screen to word.
export async function sendSignInLink(
  email: string,
): Promise<"sent" | "too-many" | "bad-address" | "failed"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<never>((_, reject) => {
    timer = setTimeout(reject, TIMEOUT_MS, new Error("no answer"));
  });
  try {
    const { error } = await Promise.race([
      currentClient().auth.signInWithOtp({
        email,
        options: { emailRedirectTo: returnTo() },
      }),
      tooLong,
    ]);
    if (!error) return "sent";
    if (error.status === 429) return "too-many";
    return error.code === "email_address_invalid" ||
      error.code === "validation_failed"
      ? "bad-address"
      : "failed";
  } catch {
    return "failed";
  } finally {
    clearTimeout(timer);
  }
}

// Stores the name and the first level (supabase/migrations/0001_init.sql). It needs a
// connection and is not queued: nothing else can be written before it. Safe to
// try again after a failure at any step.
export async function completeOnboarding(
  name: string,
  level: number,
): Promise<void> {
  const client = currentClient();
  const userId = currentUserId();
  const learner = await currentLearner();
  const token = userId === null ? null : await tokenFor(client, userId);
  if (token === null) throw new Error("nobody is signed in");
  const as = bearer(token);
  const limit = () => AbortSignal.timeout(TIMEOUT_MS);
  const profiles = () => client.from("profiles");

  // A screen left open may not know that it was done on another device. The
  // name stored then is not to be overwritten.
  const stored = await profiles()
    .select("onboarded")
    .eq("id", userId)
    .setHeader(...as)
    .abortSignal(limit())
    // The learner is waiting: say at once that it failed.
    .retry(false)
    .throwOnError();
  if (stored.data[0]?.onboarded === true) {
    await learner.reread();
    return;
  }

  const renamed = await profiles()
    .update({ display_name: name })
    .eq("id", userId)
    .select("id")
    .setHeader(...as)
    .abortSignal(limit())
    .throwOnError();
  if (renamed.data.length === 0) {
    const created = await profiles()
      .insert({ id: userId, display_name: name })
      .select("id")
      .setHeader(...as)
      .abortSignal(limit())
      .throwOnError();
    if (created.data.length !== 1) throw new Error("the name was not stored");
  }
  const { error } = await client
    .rpc("complete_onboarding", { p_level: level })
    .setHeader(...as)
    .abortSignal(limit());
  // Done before, on another device or in a try whose answer was lost.
  if (error && !error.message.startsWith("already_onboarded")) throw error;
  await learner.reread();
}

// docs/account.md, edge cases: why a link or Google sent the learner back
// without a session, read from the address they arrived at.
export function signInProblem(
  address: string,
): "expired" | "cancelled" | "failed" | null {
  const { hash, search } = new URL(address);
  const params = new URLSearchParams(hash.slice(1) || search);
  if (params.get("error_code") === "otp_expired") return "expired";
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
} as const satisfies Record<QueuedFn, string>;

export function useRefused() {
  const { refused } = useSyncExternalStore(subscribeView, currentView);
  return useMemo(
    () =>
      refused.map(({ id, fn }) => ({
        id,
        change: CHANGES[fn as QueuedFn],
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
