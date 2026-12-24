// The app shell, from sign-in to Home, against the stand-in server.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { signInProblem } from "./data/account";
import { fakeSupabase, signIn } from "./data/fake-supabase";
import { setLevel } from "./data/functions";
import { currentLearner, followSession } from "./data/learner";
import { createSupabase } from "./data/supabase";
import { SLOW_MS } from "./Home";

let server: ReturnType<typeof fakeSupabase>;
let client: ReturnType<typeof createSupabase>;
let stop: () => void;
let run = 0;
let me = "";

const onboarded = () => ({
  display_name: "Ana",
  hsk_level: 2,
  highest_unlocked_level: 3,
  onboarded: true,
});

beforeEach(() => {
  server = fakeSupabase();
  me = `shell-${String(++run)}`;
  client = createSupabase();
  stop = followSession(client);
});
afterEach(() => {
  act(() => {
    stop();
  });
  history.replaceState(null, "", "/");
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => {
  fireEvent.click(button(name));
};
const type = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const words = () => screen.findByRole("heading", { name: /^HSK \d · / });
const alertSays = (text: RegExp) => screen.findByText(text);
const signedIn = async (profile: ReturnType<typeof onboarded> | null) => {
  if (profile) server.profiles.set(me, profile);
  await signIn(client, me);
  render(<App />);
};

test("an email link needs no Google account", async () => {
  render(<App />);
  type("Email address", "test@example.com");
  click("Email me a sign-in link");
  expect(await screen.findByRole("status")).toHaveTextContent(
    "we sent a sign-in link to test@example.com",
  );
  expect(server.emails).toEqual(["test@example.com"]);
  click("Use another email");
  expect(screen.getByLabelText("Email address")).toBeInTheDocument();
});

test("a link that cannot be sent says so", async () => {
  render(<App />);
  server.state.offline = true;
  type("Email address", "test@example.com");
  click("Email me a sign-in link");
  await alertSays(/link could not be sent/);
});

// The Supabase project must list this address as a redirect URL.
test("Google is asked to come back to the sign-in screen", async () => {
  const oauth = vi
    .spyOn(client.auth, "signInWithOAuth")
    .mockResolvedValueOnce({
      data: { provider: "google", url: "" },
      error: null,
    })
    .mockRejectedValueOnce(new Error("no"));
  render(<App />);
  await act(async () => {
    click("Continue with Google");
    await Promise.resolve();
  });
  expect(oauth).toHaveBeenCalledWith({
    provider: "google",
    options: { redirectTo: `${location.origin}/sign-in` },
  });
  click("Continue with Google");
  await alertSays(/Google sign-in did not start/);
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

test("an expired link is explained on the sign-in screen", () => {
  history.replaceState(null, "", "/sign-in#error_code=otp_expired&error=x");
  render(<App />);
  expect(screen.getByRole("alert")).toHaveTextContent("has expired");
});

test("Home loads the words of the current level", async () => {
  await signedIn(onboarded());
  expect(await words()).toHaveTextContent("HSK 2 · 197 words");
  expect(location.pathname).toBe("/");
});

test("a learner without a profile is onboarded first", async () => {
  await signedIn(null);
  await screen.findByRole("heading", { name: "Welcome" });
  expect(location.pathname).toBe("/onboarding");
  click("Start learning");
  await alertSays(/Enter a name/);

  type("Your name", "  Ana ");
  fireEvent.click(screen.getByRole("radio", { name: "HSK 2" }));
  click("Start learning");
  expect(await words()).toHaveTextContent("HSK 2");
  expect(server.profiles.get(me)).toEqual({
    display_name: "Ana",
    hsk_level: 2,
    highest_unlocked_level: 2,
    onboarded: true,
  });
});

test("a profile with a name only is finished, not made again", async () => {
  await signedIn({
    ...onboarded(),
    onboarded: false,
  });
  await screen.findByRole("heading", { name: "Welcome" });
  type("Your name", "Bea");
  click("Start learning");
  await words();
  expect(server.profiles.get(me)?.display_name).toBe("Bea");
});

// docs/contracts/app.md, Offline: a proxy's answer is not the database's.
test.each([
  ["PATCH", 200, ""],
  ["PATCH", 201, "[]"],
  ["POST", 200, "[{}]"],
  ["rpc", 200, ""],
])(
  "%s answered %i %j does not finish onboarding",
  async (which, status, body) => {
    await signedIn(null);
    await screen.findByRole("heading", { name: "Welcome" });
    const real = fetch;
    vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) => {
      const request = new Request(input, init);
      const hit =
        which === "rpc"
          ? request.url.includes("/rpc/")
          : request.method === which && request.url.includes("/profiles");
      return hit
        ? Promise.resolve(new Response(body, { status }))
        : real(input, init);
    });
    type("Your name", "Ana");
    click("Start learning");
    await alertSays(/was not saved/);
    expect(location.pathname).toBe("/onboarding");

    // The next try goes through, whichever step failed.
    vi.stubGlobal("fetch", real);
    click("Start learning");
    await words();
  },
);

test("onboarding done elsewhere is not an error", async () => {
  await signedIn(null);
  await screen.findByRole("heading", { name: "Welcome" });
  server.profiles.set(me, onboarded());
  type("Your name", "Ana");
  click("Start learning");
  await words();
});

test("onboarding needs a connection and says so", async () => {
  await signedIn(null);
  await screen.findByRole("heading", { name: "Welcome" });
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  act(() => {
    dispatchEvent(new Event("offline"));
  });
  expect(screen.getByRole("status")).toHaveTextContent("Connect to save");
  expect(button("Start learning")).toBeDisabled();
  online.mockReturnValue(true);
  act(() => {
    dispatchEvent(new Event("online"));
  });
  expect(button("Start learning")).toBeEnabled();
});

const onboardedHome = async () => {
  await signedIn(onboarded());
  await words();
};
const signInScreen = () => screen.findByLabelText("Email address");
const stored = async () =>
  (await indexedDB.databases()).map((database) => database.name);

test("signing out removes what the device kept", async () => {
  await onboardedHome();
  expect(await stored()).toContain(`learner:${me}`);
  click("Sign out");
  await signInScreen();
  await vi.waitFor(async () => {
    expect(await stored()).not.toContain(`learner:${me}`);
  });
});

// docs/contracts/app.md, Offline: signing out with unsent changes warns first.
test("signing out with unsent changes warns first", async () => {
  await onboardedHome();
  server.state.down = true;
  await act(() => setLevel(3));
  click("Sign out");
  await alertSays(/1 change has not been sent yet/);
  click("Stay signed in");
  expect(button("Sign out")).toBeInTheDocument();

  await act(() => setLevel(1));
  click("Sign out");
  await alertSays(/2 changes have not been sent yet/);
  click("Sign out and delete");
  await signInScreen();
});

test("a refused change is listed until dismissed", async () => {
  await onboardedHome();
  const { outbox } = await currentLearner();
  await act(() => outbox.add({ fn: "set_level", args: { p_level: 4 } }));
  await alertSays(/Change of level: level_not_available/);
  click("Dismiss");
  await vi.waitFor(() => {
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
  });
});

// A request that hangs never ends.
test("a long wait offers a way out", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  server.state.down = true;
  server.profiles.set(me, onboarded());
  await signIn(client, me);
  render(<App />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  act(() => {
    vi.advanceTimersByTime(SLOW_MS);
  });
  const reload = vi.fn();
  const { href, origin, pathname, search, hash } = location;
  vi.stubGlobal("location", { href, origin, pathname, search, hash, reload });
  click("Reload");
  expect(reload).toHaveBeenCalledOnce();
});

// After a new version is deployed, an open page asks for files that are gone.
test("a part that cannot be fetched asks for a reload", async () => {
  await onboardedHome();
  act(() => {
    dispatchEvent(new Event("vite:preloadError"));
  });
  expect(screen.getByRole("alert")).toHaveTextContent("Reload the page");
});
