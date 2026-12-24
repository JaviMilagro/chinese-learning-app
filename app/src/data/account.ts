// Signing in and out, and what the server refused. Features call these and
// never Supabase itself.

import { useSyncExternalStore } from "react";
import {
  currentClient,
  currentLearner,
  currentUserId,
  currentView,
  subscribeView,
} from "./learner";
import { bearer } from "./remote";
import { tokenFor } from "./supabase";

// Onboarding is not queued, so a request that hangs is given up.
const TIMEOUT_MS = 15_000;

// Where Google and the email link bring the learner back. The Supabase project
// must list this address as a redirect URL.
const returnTo = () => `${location.origin}/sign-in`;

export async function signInWithGoogle(): Promise<void> {
  const { error } = await currentClient().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: returnTo() },
  });
  if (error) throw error;
}

export async function sendSignInLink(email: string): Promise<void> {
  const { error } = await currentClient().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: returnTo() },
  });
  if (error) throw error;
}

// Stores the name and the first level (docs/contracts/schema.sql). It needs a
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

// How many changes are still only on this device.
export async function countUnsent(): Promise<number> {
  const { outbox } = await currentLearner();
  return (await outbox.unsent()).length;
}

// Signs this device out, also with no connection, and removes what it kept for
// the learner. Ask `countUnsent` first: those changes are lost.
export async function signOut(): Promise<void> {
  const { outbox } = await currentLearner();
  await currentClient().auth.signOut({ scope: "local" });
  await outbox.wipe();
}

export function useRefused() {
  return useSyncExternalStore(subscribeView, currentView).refused;
}

export async function dismissRefused(id: number): Promise<void> {
  const { outbox } = await currentLearner();
  await outbox.dismiss(id);
}
