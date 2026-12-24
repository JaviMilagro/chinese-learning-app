// Signing in and out, and onboarding, at the data layer: docs/account.md and
// docs/contracts/app.md.

import { act } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { onboarded, stored, setUpShell } from "./test-shell";
import {
  codeWasRefused,
  completeOnboarding,
  countUnsaved,
  sendSignInLink,
  signInProblem,
  signInWithGoogle,
  signOut,
  TIMEOUT_MS,
} from "./account";
import { signIn } from "./fake-supabase";
import { setLevel } from "./functions";
import { currentLearner, currentView } from "./learner";
import { storedUserId } from "./supabase";

const shell = setUpShell("account");

const database = () => `learner:${shell.me}`;
const signedIn = async () => {
  shell.server.profiles.set(shell.me, onboarded());
  await act(() => signIn(shell.client, shell.me));
  await vi.waitFor(() => {
    expect(currentView().profile?.onboarded).toBe(true);
  });
};
// An answer that comes when the test says.
const held = () => {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
};

// docs/account.md §3.2 and §3.3.
test("onboarding stores the name and level, as the learner", async () => {
  await act(() => signIn(shell.client, shell.me));
  await act(() => completeOnboarding("Ana", 2));
  expect(shell.server.profiles.get(shell.me)).toEqual({
    ...onboarded(),
    highest_unlocked_level: 2,
  });
  // docs/contracts/app.md: a write is only sent with its learner's session.
  const writes = shell.server.calls.filter((call) => call.method !== "GET");
  expect(writes.map((call) => call.as)).toEqual([shell.me, shell.me, shell.me]);
});

test("a name given before is changed, not made again", async () => {
  shell.server.profiles.set(shell.me, { ...onboarded(), onboarded: false });
  await act(() => signIn(shell.client, shell.me));
  await act(() => completeOnboarding("Bea", 1));
  expect(shell.server.profiles.get(shell.me)?.display_name).toBe("Bea");
});

test("a screen left open does not rename an onboarded learner", async () => {
  await act(() => signIn(shell.client, shell.me));
  shell.server.profiles.set(shell.me, onboarded());
  await act(() => completeOnboarding("Typed", 1));
  expect(shell.server.profiles.get(shell.me)).toEqual(onboarded());
  expect(currentView().profile?.name).toBe("Ana");
});

test("onboarding gives up on a request that hangs", async () => {
  await act(() => signIn(shell.client, shell.me));
  const given = new AbortController();
  given.abort();
  const limit = vi.spyOn(AbortSignal, "timeout").mockReturnValue(given.signal);
  await expect(completeOnboarding("Ana", 1)).rejects.toThrow();
  expect(limit).toHaveBeenCalledWith(TIMEOUT_MS);
});

// docs/contracts/app.md, Offline: the name is the one table write.
test("no other table write is taken as done", async () => {
  await signedIn();
  const { error } = await shell.client
    .from("review_items")
    .update({ reps: 1 })
    .eq("user_id", shell.me)
    .select();
  expect(error?.message).toBe("not the database's answer");
});

// docs/contracts/app.md, Offline: signing out removes this device's copy.
test.each(["online", "offline"])("signing out %s ends it here", async (at) => {
  await signedIn();
  shell.server.state.offline = at === "offline";
  await act(() => signOut());
  expect(storedUserId()).toBeNull();
  expect(await stored()).not.toContain(database());
  await vi.waitFor(() => {
    expect(shell.server.ended).toEqual(at === "online" ? [shell.me] : []);
  });
});

test("signing out does not wait for a server that never answers", async () => {
  await signedIn();
  shell.server.state.logoutHeld = held().promise;
  await act(() => signOut());
  expect(await stored()).not.toContain(database());
});

test("a late answer leaves the next session alone", async () => {
  await signedIn();
  const logout = held();
  shell.server.state.logoutHeld = logout.promise;
  await act(() => signOut());
  await signedIn();
  shell.server.state.down = true;
  await act(() => setLevel(3));
  logout.release();
  await vi.waitFor(() => {
    expect(shell.server.ended).toEqual([shell.me]);
  });
  expect(storedUserId()).toBe(shell.me);
  expect(await countUnsaved()).toBe(1);
});

test("a sign-out cut short is finished at the next start", async () => {
  await signedIn();
  // Closing the app right after the sign-out began.
  vi.spyOn(indexedDB, "deleteDatabase").mockImplementationOnce(
    () => ({}) as IDBOpenDBRequest,
  );
  void signOut();
  await vi.waitFor(() => {
    expect(storedUserId()).toBeNull();
  });
  expect(await stored()).toContain(database());
  shell.restart();
  await vi.waitFor(async () => {
    expect(await stored()).not.toContain(database());
  });
});

test("another tab's sign-out is followed", async () => {
  await signedIn();
  localStorage.clear();
  act(() => {
    dispatchEvent(new StorageEvent("storage", { key: null }));
  });
  expect(currentView().profile).toBeUndefined();
  await expect(async () => currentLearner()).rejects.toThrow("nobody");
});

test("changes the server refused count as not saved", async () => {
  await signedIn();
  const { outbox } = await currentLearner();
  await act(() => outbox.add({ fn: "set_level", args: { p_level: 4 } }));
  await vi.waitFor(async () => {
    expect(await outbox.refused()).toHaveLength(1);
  });
  expect(await countUnsaved()).toBe(1);
});

// docs/account.md, edge cases: whoever wrote the link would choose the account.
const STRANGER =
  "#access_token=a&refresh_token=b&expires_in=3600&token_type=bearer";
test.each(["signed in", "signed out"])(
  "tokens in the address change nothing when %s",
  async (at) => {
    if (at === "signed in") await signedIn();
    history.replaceState(null, "", `/sign-in${STRANGER}`);
    shell.restart();
    await act(() => shell.client.auth.initialize());
    expect(storedUserId()).toBe(at === "signed in" ? shell.me : null);
    // Nor do they stay in the address or the history.
    expect(location.href).toBe(`${location.origin}/sign-in`);
  },
);

test("an email link comes back to the sign-in screen and signs in", async () => {
  expect(await sendSignInLink("test@example.com")).toBe("sent");
  expect(shell.server.emails).toEqual([
    { email: "test@example.com", returnTo: `${location.origin}/sign-in` },
  ]);
  history.replaceState(null, "", `/sign-in?code=code-${shell.me}`);
  shell.restart();
  expect(await codeWasRefused(location.href)).toBe(false);
  expect(storedUserId()).toBe(shell.me);
});

test("a link opened in another browser does not sign in", async () => {
  history.replaceState(null, "", `/sign-in?code=code-${shell.me}`);
  shell.restart();
  expect(await codeWasRefused(location.href)).toBe(true);
  expect(storedUserId()).toBeNull();
  expect(await codeWasRefused(`${location.origin}/sign-in`)).toBe(false);
});

test.each([
  [429, "over_email_send_rate_limit", "too-many"],
  [400, "email_address_invalid", "bad-address"],
  [400, "validation_failed", "bad-address"],
  [500, "unexpected_failure", "failed"],
])("a link refused with %i %s is %s", async (status, code, outcome) => {
  shell.server.state.noLink = { status, code };
  expect(await sendSignInLink("test@example.com")).toBe(outcome);
});

test("a link request that hangs is given up", async () => {
  await shell.client.auth.initialize();
  shell.server.state.linkHeld = held().promise;
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const sending = sendSignInLink("test@example.com");
  await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
  expect(await sending).toBe("failed");
});

// docs/account.md §3.1: Google, or an email link.
test("Google is asked to come back to the sign-in screen", async () => {
  const oauth = vi
    .spyOn(shell.client.auth, "signInWithOAuth")
    .mockResolvedValue({
      data: { provider: "google", url: "" },
      error: null,
    });
  await signInWithGoogle();
  expect(oauth).toHaveBeenCalledWith({
    provider: "google",
    options: { redirectTo: `${location.origin}/sign-in` },
  });
});

// docs/account.md, edge cases.
test.each([
  ["#error=access_denied&error_code=otp_expired", "expired"],
  ["?error=access_denied", "cancelled"],
  ["#error=server_error", "failed"],
  ["#access_token=x", null],
])("the address %s", (tail, problem) => {
  expect(signInProblem(`https://app.test/sign-in${tail}`)).toBe(problem);
});
