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
import { expireSession, signIn } from "./fake-supabase";
import { setLevel } from "./functions";
import { currentLearner, currentView } from "./learner";
import { openOutbox } from "./outbox";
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

// The first answer was lost, or another device finished, with another level.
test("a level that is not unlocked is not set, and the kept one is told", async () => {
  await act(() => signIn(shell.client, shell.me));
  await act(() => completeOnboarding("Ana", 1));
  let kept: number | null = null;
  await act(async () => {
    kept = await completeOnboarding("Ana", 3);
  });
  expect(kept).toBe(1);
  expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(1);
});

test("an unlocked level picked after it was done is set", async () => {
  await act(() => signIn(shell.client, shell.me));
  await act(() => completeOnboarding("Ana", 3));
  let kept: number | null = 0;
  await act(async () => {
    kept = await completeOnboarding("Ana", 2);
  });
  expect(kept).toBeNull();
  expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(2);
  expect(currentView().profile?.hskLevel).toBe(2);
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
  // The level picked, which is unlocked, is set; nothing else changes.
  expect(shell.server.profiles.get(shell.me)).toEqual({
    ...onboarded(),
    hsk_level: 1,
  });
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
  // Nothing to see is no name.
  [{ given_name: "\u200B", full_name: "\u200B Ana García" }, "Ana"],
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

// A token is base64url, which a name in it can make hold "-" and "_".
test("a token is read whatever letters it holds", () => {
  const payload = Buffer.from(
    JSON.stringify({ name: "王小明~~>>??", amr: [{ method: "oauth" }] }),
  ).toString("base64url");
  expect(payload).toContain("-");
  expect(payload).toContain("_");
  const access_token = `x.${payload}.y`;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ access_token }));
  const { result } = renderHook(useAuthUser);
  expect(result.current.method).toBe("google");
});

test("a token that does not say how it began is an email link's", () => {
  const access_token = `x.${Buffer.from("{}").toString("base64url")}.y`;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ access_token }));
  const { result } = renderHook(useAuthUser);
  expect(result.current.method).toBe("email");
});

test("a renewed session still says how it began", async () => {
  shell.server.metadata.set(shell.me, { full_name: "Ana García" });
  await act(() => signIn(shell.client, shell.me, "oauth"));
  await act(() => shell.client.auth.refreshSession());
  const { result } = renderHook(useAuthUser);
  expect(result.current).toEqual({ givenName: "Ana", method: "google" });
});

// Answers some requests in the server's place.
const instead = (
  wanted: (request: Request) => boolean,
  answer: (request: Request) => Promise<Response>,
) => {
  const real = fetch;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    return wanted(request) ? answer(request) : real(input, init);
  });
};
const reads = (request: Request) => request.method === "GET";

// docs/account.md §3.4: a stored name is saved, whatever can be read after.
test.each([
  ["fails", () => Promise.resolve(new Response("no", { status: 500 }))],
  ["finds no connection", () => Promise.reject(new TypeError("offline"))],
  ["never answers", () => new Promise<Response>(() => undefined)],
])("a saved name shows when the read after it %s", async (_, answer) => {
  await signedIn();
  instead(reads, answer);
  await act(() => saveName("Bea"));
  expect(currentView().profile?.name).toBe("Bea");
});

test("onboarding is done when the read after it fails", async () => {
  await act(() => signIn(shell.client, shell.me));
  await vi.waitFor(() => {
    expect(currentView().profile).toBeNull();
  });
  instead(
    (request) => reads(request) && request.url.includes("review_items"),
    () => Promise.reject(new TypeError("offline")),
  );
  await act(() => completeOnboarding("Ana", 2));
  expect(currentView().profile?.onboarded).toBe(true);
});

// A level waiting to be sent holds the sending lock.
test("a saved name does not wait for what is being sent", async () => {
  await signedIn();
  instead(
    (request) => request.url.includes("set_level"),
    () => new Promise<Response>(() => undefined),
  );
  await act(() => setLevel(1));
  await act(() => saveName("Bea"));
  expect(currentView().profile?.name).toBe("Bea");
  expect(currentView().profile?.hskLevel).toBe(1);
});

test("a read that began before the name was saved does not undo it", async () => {
  await signedIn();
  const hold = held();
  const real = fetch;
  let first = true;
  let saved = false;
  vi.stubGlobal("fetch", async (input: RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    const answer = await real(input, init);
    // The answer is made before the rename, and arrives after it.
    if (first && reads(request) && request.url.includes("profiles")) {
      first = false;
      const old = Response.json([onboarded()]);
      await hold.promise;
      return old;
    }
    // Nothing read after the save is answered, so only the held read could
    // change the name.
    if (saved && reads(request)) return new Promise<Response>(() => undefined);
    return answer;
  });
  const learner = await currentLearner();
  const reading = learner.reread();
  await vi.waitFor(() => {
    expect(first).toBe(false);
  });
  await act(() => saveName("Bea"));
  saved = true;
  await act(async () => {
    hold.release();
    await reading;
  });
  // What the device holds, which the screen is read from.
  const { profile } = await learner.outbox.snapshot();
  expect(profile).toMatchObject({ display_name: "Bea" });
});

test("two saves of a first name both go through", async () => {
  await act(() => signIn(shell.client, shell.me));
  await act(async () => {
    await Promise.all([saveName("Ana"), saveName("Bea")]);
  });
  expect(shell.server.profiles.get(shell.me)?.display_name).toBe("Bea");
});

test("a rename that hangs is given up", async () => {
  await signedIn();
  const limits: number[] = [];
  const real = AbortSignal.timeout.bind(AbortSignal);
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    limits.push(ms);
    return real(20);
  });
  instead(
    (request) => request.method === "PATCH",
    (request) =>
      new Promise((_, reject) => {
        request.signal.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      }),
  );
  await expect(saveName("Bea")).rejects.toThrow();
  expect(limits).toContain(TIMEOUT_MS);
});

test("an expired session with no connection is said to be no connection", async () => {
  await signedIn();
  expireSession(shell.me);
  shell.restart();
  shell.server.state.offline = true;
  await currentLearner();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const saving = expect(saveName("Bea")).rejects.toThrow(
    /no (answer|connection)/,
  );
  await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
  await saving;
});

// Another tab has this one's outbox open too, with a counter of its own.
test("a read of another tab that began before the name was saved", async () => {
  await signedIn();
  const learner = await currentLearner();
  const other = await openOutbox(shell.me, () =>
    Promise.resolve({ outcome: "retry" }),
  );
  const hold = held();
  let began = false;
  const reading = other.replace(async () => {
    began = true;
    await hold.promise;
    return { profile: onboarded(), rows: [] };
  });
  await vi.waitFor(() => {
    expect(began).toBe(true);
  });
  await act(() => saveName("Bea"));
  hold.release();
  await reading;
  expect((await learner.outbox.snapshot()).profile).toMatchObject({
    display_name: "Bea",
  });
  other.close();
});

test("a level sent while the name was saved does not undo it", async () => {
  await signedIn();
  const hold = held();
  const real = fetch;
  let read = false;
  let saved = false;
  vi.stubGlobal("fetch", async (input: RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    // Nothing read after the save is answered.
    if (saved && reads(request)) return new Promise<Response>(() => undefined);
    const answer = await real(input, init);
    // The row read back after the level was sent, from before the rename.
    if (!read && reads(request) && request.url.includes("profiles")) {
      read = true;
      const old = Response.json([{ ...onboarded(), hsk_level: 1 }]);
      await hold.promise;
      return old;
    }
    return answer;
  });
  await act(() => setLevel(1));
  await vi.waitFor(() => {
    expect(read).toBe(true);
  });
  await act(() => saveName("Bea"));
  saved = true;
  hold.release();
  const { outbox } = await currentLearner();
  await vi.waitFor(async () => {
    expect(await outbox.unsent()).toEqual([]);
  });
  expect((await outbox.snapshot()).profile).toMatchObject({
    display_name: "Bea",
  });
});

test("a name saved as the learner signs out does not throw", async () => {
  await signedIn();
  instead(
    (request) => request.method === "PATCH",
    async () => {
      (await currentLearner()).outbox.close();
      return Response.json([{ ...onboarded(), display_name: "Bea" }]);
    },
  );
  await expect(saveName("Bea")).resolves.toBeUndefined();
});

test("after a saved name the rows are read again", async () => {
  await signedIn();
  shell.server.items(shell.me).clear();
  const before = shell.server.calls.filter((c) =>
    c.path.endsWith("/review_items"),
  ).length;
  await act(() => saveName("Bea"));
  await vi.waitFor(() => {
    expect(
      shell.server.calls.filter((c) => c.path.endsWith("/review_items")).length,
    ).toBeGreaterThan(before);
  });
});

test("onboarding done elsewhere shows at once", async () => {
  await act(() => signIn(shell.client, shell.me));
  await vi.waitFor(() => {
    expect(currentView().profile).toBeNull();
  });
  const real = fetch;
  let done = false;
  vi.stubGlobal("fetch", async (input: RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    // The other device gets there between the name and the level.
    if (request.url.includes("complete_onboarding")) {
      shell.server.profiles.set(shell.me, onboarded());
      done = true;
    }
    // Nothing else is read, so only what onboarding keeps can show.
    else if (done && request.url.includes("review_items"))
      return new Promise<Response>(() => undefined);
    return real(input, init);
  });
  await act(() => completeOnboarding("Ana", 2));
  expect(currentView().profile?.onboarded).toBe(true);
});

test("onboarding before anything could be read still shows as done", async () => {
  instead(
    (request) => reads(request) && request.url.includes("review_items"),
    () => Promise.reject(new TypeError("offline")),
  );
  await act(() => signIn(shell.client, shell.me));
  await act(() => completeOnboarding("Ana", 2));
  expect(currentView().profile?.onboarded).toBe(true);
  // The rows are still unread, and are not shown as none.
  expect(currentView().items).toBeUndefined();
});

test("no token for the learner signed in is said to be no connection", async () => {
  await signedIn();
  vi.spyOn(shell.client.auth, "getSession").mockResolvedValue({
    data: { session: null },
    error: null,
  });
  await expect(saveName("Bea")).rejects.toThrow("no connection");
});
