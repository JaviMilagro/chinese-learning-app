// Signing in and out, and onboarding, at the data layer: docs/account.md and
// docs/contracts/app.md.

import { act, renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { onboarded, stored, setUpShell } from "./test-shell";
import {
  codeFailed,
  completeOnboarding,
  countUnsaved,
  saveName,
  sendSignInLink,
  signInProblem,
  signInWithGoogle,
  signOut,
  TIMEOUT_MS,
  useAuthUser,
} from "./account";
import { signIn } from "./fake-supabase";
import { setLevel } from "./functions";
import { currentLearner, currentView } from "./learner";
import { SESSION_KEY, storedUserId } from "./supabase";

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

// Whose session each write carried.
const writers = () =>
  shell.server.calls
    .filter((call) => call.method !== "GET")
    .map((call) => call.as);

// docs/account.md §3.2 and §3.3.
test("onboarding stores the name and level, as the learner", async () => {
  await act(() => signIn(shell.client, shell.me));
  await act(() => completeOnboarding("Ana", 2));
  expect(shell.server.profiles.get(shell.me)).toEqual({
    ...onboarded(),
    highest_unlocked_level: 2,
  });
  // docs/contracts/app.md: a write is only sent with its learner's session.
  expect(writers()).toEqual([shell.me, shell.me, shell.me]);
});

// docs/contracts/app.md: also when somebody else signs in half way.
test("every onboarding write carries the session it began with", async () => {
  await act(() => signIn(shell.client, shell.me));
  const real = fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo, init?: RequestInit) => {
    const renaming = new Request(input, init).method === "PATCH";
    const answer = await real(input, init);
    if (renaming) await signIn(shell.client, "somebody-else");
    return answer;
  });
  // It may give up once the other session is followed.
  await act(async () => {
    await completeOnboarding("Ana", 1).catch(() => undefined);
  });
  const writes = shell.server.calls.filter((call) => call.method !== "GET");
  expect(writes.length).toBeGreaterThan(1);
  expect(new Set(writes.map((call) => call.as))).toEqual(new Set([shell.me]));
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

// docs/contracts/app.md, Offline: signing out wipes the learner's data.
const leftToWipe = (id: string) => {
  localStorage.setItem("chinese-learning-app.wipe", JSON.stringify([id]));
};

test("old data is wiped before its learner is opened again", async () => {
  await signedIn();
  shell.server.state.down = true;
  await act(() => setLevel(3));
  localStorage.removeItem(SESSION_KEY);
  act(() => {
    dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));
  });
  leftToWipe(shell.me);
  await act(() => signIn(shell.client, shell.me));
  expect(await countUnsaved()).toBe(0);
});

test("a wipe that cannot finish holds up no other learner", async () => {
  leftToWipe("someone-else");
  vi.spyOn(indexedDB, "deleteDatabase").mockReturnValue({} as IDBOpenDBRequest);
  shell.restart();
  await signedIn();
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
  // Other devices stay signed in.
  expect(shell.server.scopes).toEqual(at === "online" ? ["local"] : []);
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

// Asks for a link, and gives the address that opening it leads to.
const linkFor = async (email: string) => {
  expect(await sendSignInLink(email)).toBe("sent");
  const { returnTo, challenge } = shell.server.emails.at(-1) ?? {};
  return `${String(returnTo)}&code=code-${shell.me}.${String(challenge)}`;
};
const openLink = async (address: string) => {
  history.replaceState(null, "", address);
  shell.restart();
  return codeFailed(location.href);
};

test("an email link comes back to the sign-in screen and signs in", async () => {
  const link = await linkFor("test@example.com");
  expect(link).toContain(`${location.origin}/sign-in?sb_flow_id=`);
  expect(await openLink(link)).toBe(false);
  expect(storedUserId()).toBe(shell.me);
});

// docs/account.md, edge cases: asking again must not spoil the first link.
test.each([
  [
    "a second request refused",
    async () => {
      shell.server.state.noLink = { status: 429, code: "over_limit" };
      expect(await sendSignInLink("test@example.com")).toBe("too-many");
    },
  ],
  [
    "a second request dropped",
    async () => {
      shell.server.state.offline = true;
      expect(await sendSignInLink("test@example.com")).toBe("failed");
    },
  ],
  [
    "Google cancelled",
    async () => {
      await shell.client.auth.signInWithOAuth({
        provider: "google",
        options: { skipBrowserRedirect: true },
      });
    },
  ],
  [
    "a stranger's code",
    async () => {
      expect(await openLink("/sign-in?code=code-stranger.x")).toBe(true);
    },
  ],
  [
    "a stranger's code and flow",
    async () => {
      const flow = "0".repeat(32);
      expect(
        await openLink(`/sign-in?sb_flow_id=${flow}&code=code-stranger.x`),
      ).toBe(true);
    },
  ],
])("the first link still works after %s", async (_, meanwhile) => {
  const link = await linkFor("test@example.com");
  await meanwhile();
  Object.assign(shell.server.state, { noLink: null, offline: false });
  expect(await openLink(link)).toBe(false);
  expect(storedUserId()).toBe(shell.me);
});

test("a link opened in another browser does not sign in", async () => {
  const address = `${location.origin}/sign-in?code=code-${shell.me}`;
  expect(await openLink(address)).toBe(true);
  expect(storedUserId()).toBeNull();
  expect(await codeFailed(`${location.origin}/sign-in`)).toBe(false);
});

test.each([500, 503])(
  "a code that could not be exchanged (%i) is said to have failed",
  async (status) => {
    const link = await linkFor("test@example.com");
    shell.server.state.noExchange = status;
    expect(await openLink(link)).toBe(true);
  },
);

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

// docs/account.md §3.2: given_name, else the first word of full_name, else none.
test.each([
  [{ given_name: " Ana María ", full_name: "Somebody Else" }, "Ana María"],
  [{ full_name: "  Ana  García " }, "Ana"],
  [{ given_name: "  ", full_name: "王小明" }, "王小明"],
  [{ given_name: 7, full_name: null }, ""],
  [{}, ""],
])("the first name suggested from %j", async (metadata, givenName) => {
  shell.server.metadata.set(shell.me, metadata);
  await act(() => signIn(shell.client, shell.me));
  const { result } = renderHook(useAuthUser);
  expect(result.current.givenName).toBe(givenName);
});

// docs/account.md §3.4: how they signed in this time.
test.each([
  ["oauth", "google"],
  ["magiclink", "email"],
] as const)("a session that began by %s is %s", async (method, expected) => {
  await act(() => signIn(shell.client, shell.me, method));
  const { result } = renderHook(useAuthUser);
  expect(result.current.method).toBe(expected);
});

test("a token that cannot be read is not taken for Google's", () => {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ access_token: "x.?.y" }));
  const { result } = renderHook(useAuthUser);
  expect(result.current).toEqual({ givenName: "", method: "email" });
});

// docs/account.md §3.2 and §3.4: the profile row is created, then renamed.
test("saving the name creates the profile, then renames it", async () => {
  await act(() => signIn(shell.client, shell.me));
  await act(() => saveName("Ana"));
  await act(() => saveName("Bea"));
  expect(shell.server.profiles.get(shell.me)).toEqual({
    display_name: "Bea",
    hsk_level: null,
    highest_unlocked_level: null,
    onboarded: false,
  });
  await vi.waitFor(() => {
    expect(currentView().profile?.name).toBe("Bea");
  });
  expect(writers()).toEqual([shell.me, shell.me, shell.me]);
});

test("a name that cannot be saved is said so, and not queued", async () => {
  await signedIn();
  shell.server.state.down = true;
  await expect(saveName("Bea")).rejects.toThrow();
  expect(await countUnsaved()).toBe(0);
  expect(shell.server.profiles.get(shell.me)?.display_name).toBe("Ana");
});

test("saving a name needs somebody signed in", async () => {
  await expect(saveName("Ana")).rejects.toThrow("nobody is signed in");
});
