// Sign-in by invitation: docs/account.md §2.1 and §8.

import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { signInProblem, signInWays, useAuthUser } from "../../data/account";
import { signIn } from "../../data/fake-supabase";
import { setUpShell } from "../../data/test-shell";
import { standInForDialog } from "../../ui/test-dialog";
import { onboardingRoutes, signInRoutes } from "./routes";
import { button, click, connection } from "./testing";

const shell = setUpShell("invitation");
standInForDialog();
beforeEach(() => {
  history.replaceState(null, "", "/sign-in");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

// Account's screens, with a heading where Home would be.
const Screens = () =>
  useRoutes([
    ...signInRoutes,
    ...onboardingRoutes,
    { path: "/", element: <h1>Home</h1> },
  ]);
const open = () => {
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
};
const type = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const says = async (text: string) => {
  expect(await screen.findByRole("alert")).toHaveTextContent(text);
};

test.each([
  ["", "google email"],
  ["password", "password"],
  ["google", "google"],
  [" Password ", "password"],
  [" Google , EMAIL ", "google email"],
  ["password,email", "email password"],
  ["pasword", "google email"],
])("VITE_SIGN_IN %j shows %s", (value, shown) => {
  vi.stubEnv("VITE_SIGN_IN", value);
  const ways = signInWays();
  expect(
    (["google", "email", "password"] as const).filter((way) => ways[way]),
  ).toEqual(shown.split(" "));
});

const passwordAlone = () => {
  vi.stubEnv("VITE_SIGN_IN", "password");
  open();
};
const tryToSignIn = (password = "correct horse") => {
  type("Email address", " learner@example.com ");
  type("Password", password);
  click("Sign in");
};
// What Supabase answers a try with.
const answers = (error: object | null) =>
  vi.spyOn(shell.client.auth, "signInWithPassword").mockResolvedValue({
    data: { user: null, session: null },
    error,
  } as never);

test("password alone: its two boxes, what a phone saves them by, and no other way", () => {
  passwordAlone();
  const email = screen.getByLabelText("Email address");
  expect(email).toHaveAttribute("autocomplete", "username");
  expect(email).toHaveAttribute("name", "email");
  expect(screen.queryByText("or sign in with email")).toBeNull();
  const password = screen.getByLabelText("Password");
  expect(password).toHaveAttribute("autocomplete", "current-password");
  expect(password).toHaveAttribute("type", "password");
  click("Show");
  expect(password).toHaveAttribute("type", "text");
  click("Hide");
  expect(password).toHaveAttribute("type", "password");
  screen.getByText("Forgot it? Ask the person who invited you.");
  expect(screen.queryByRole("button", { name: /Google|link/ })).toBeNull();
  expect(document.body.textContent).not.toMatch(/Google|link|invitation/);
});

test("the privacy sheet says what is kept with a password", () => {
  passwordAlone();
  click("Privacy details");
  const sheet = screen.getByRole("dialog", { name: "What we store" });
  expect(sheet).toHaveTextContent(
    "keeps your email address and a scrambled copy of your password.",
  );
  expect(sheet).not.toHaveTextContent(/Google|email links/);
});

test.each([
  [
    { status: 400, code: "invalid_credentials" },
    "That email and password do not match.",
  ],
  [
    { status: 429, code: "over_request_rate_limit" },
    "Too many tries. Wait a few minutes and try again.",
  ],
  [
    // Answered before the password is looked at, so it may not be told apart.
    { status: 400, code: "user_banned" },
    "That email and password do not match.",
  ],
  [
    { status: 500, name: "AuthRetryableFetchError" },
    "Sign-in did not work. Try again.",
  ],
  [
    { status: 400, code: "email_not_confirmed" },
    "This account cannot sign in. Ask the person who invited you.",
  ],
  [
    { status: 0, name: "AuthRetryableFetchError" },
    "The server could not be reached. Check your connection and try again.",
  ],
  [
    { status: 422, code: "email_provider_disabled" },
    "Sign-in did not work. Try again.",
  ],
])("%j says %s", async (error, sentence) => {
  passwordAlone();
  const ask = answers(error);
  tryToSignIn();
  await says(sentence);
  expect(button("Sign in")).toBeEnabled();
  // The address without the spaces a paste brings; the password as typed.
  expect(ask).toHaveBeenCalledWith({
    email: "learner@example.com",
    password: "correct horse",
  });
});

test("a request that never gets there says so", async () => {
  passwordAlone();
  vi.spyOn(shell.client.auth, "signInWithPassword").mockRejectedValue(
    new TypeError("Failed to fetch"),
  );
  tryToSignIn();
  await says("The server could not be reached.");
});

test("offline, nothing can be sent and it says why", () => {
  passwordAlone();
  connection(false);
  expect(button("Sign in")).toBeDisabled();
  screen.getByText(/You're offline/);
});

// The stand-in's way in, in place of the answer of a password. With no profile
// yet, the guard of the app then leads to the name (routes.test.tsx).
test("the right pair leaves the sign-in screen", async () => {
  vi.spyOn(shell.client.auth, "signInWithPassword").mockImplementation(
    async () => {
      await signIn(shell.client, shell.me, "password");
      return { data: {}, error: null } as never;
    },
  );
  passwordAlone();
  tryToSignIn();
  await screen.findByRole("heading", { name: "Home" });
});

test("a session begun with a password is told from a link", async () => {
  await signIn(shell.client, shell.me, "password");
  const { result } = renderHook(useAuthUser);
  expect(result.current.method).toBe("password");
});

test("with an email link beside it, one address serves both", async () => {
  vi.stubEnv("VITE_SIGN_IN", "password,email");
  open();
  type("Email address", "learner@example.com");
  click("Email me a sign-in link");
  await screen.findByRole("heading", { name: "Check your inbox" });
});

// What Supabase puts in the address it sends a refused visitor back to.
const REFUSED =
  "error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed+for+this+instance";
const INVITATION =
  "This app is by invitation for now. Ask the person who sent you the link.";

// Asks for a link that Supabase refuses with this code, as for a stranger.
async function askForRefusedLink(code: string) {
  vi.spyOn(shell.client.auth, "signInWithOtp").mockResolvedValue({
    data: { user: null, session: null },
    error: { status: 422, code },
  } as never);
  open();
  type("Email address", "nobody@example.com");
  click("Email me a sign-in link");
  await says(INVITATION);
}

test("a refusal for want of an invitation is not a cancellation", () => {
  const at = "https://app.test/sign-in";
  expect(signInProblem(`${at}?${REFUSED}#${REFUSED}&sb=`)).toBe("uninvited");
  expect(signInProblem(`${at}#error=access_denied`)).toBe("cancelled");
});

test("someone not invited who tries Google is told so", async () => {
  history.replaceState(null, "", `/sign-in?${REFUSED}#${REFUSED}&sb=`);
  open();
  await says(INVITATION);
  expect(button("Continue with Google")).toBeEnabled();
});

test("an email address that is not invited is told so", async () => {
  await askForRefusedLink("otp_disabled");
});

test("with Google alone there is no email form and no word of it", async () => {
  vi.stubEnv("VITE_SIGN_IN", "google");
  history.replaceState(null, "", "/sign-in#error=access_denied");
  open();
  await says("Google sign-in was cancelled. Try again.");
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(document.body.textContent).not.toMatch(/link|or sign in/i);
});

test("without Google, no refusal names it", async () => {
  history.replaceState(null, "", "/sign-in#error=access_denied");
  passwordAlone();
  await says("Sign-in did not work. Try again.");
  expect(document.body.textContent).not.toMatch(/Google/);
});

test("with a link alone the browser is asked for an email address", () => {
  vi.stubEnv("VITE_SIGN_IN", "email");
  open();
  expect(screen.getByLabelText("Email address")).toHaveAttribute(
    "autocomplete",
    "email",
  );
});

test("with all three ways, no line says that no password is needed", () => {
  vi.stubEnv("VITE_SIGN_IN", "google,email,password");
  open();
  screen.getByText("or sign in with email");
  expect(screen.queryByText(/No password needed/)).toBeNull();
});

test("a link is not asked for without an address", () => {
  vi.stubEnv("VITE_SIGN_IN", "password,email");
  const ask = vi.spyOn(shell.client.auth, "signInWithOtp");
  open();
  click("Email me a sign-in link");
  expect(ask).not.toHaveBeenCalled();
});

test("a password that gets no answer is given up after 15 seconds", async () => {
  vi.useFakeTimers();
  vi.spyOn(shell.client.auth, "signInWithPassword").mockReturnValue(
    new Promise(() => undefined),
  );
  passwordAlone();
  tryToSignIn();
  await act(() => vi.advanceTimersByTimeAsync(14_999));
  expect(button("Sign in")).toBeDisabled();
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "The server could not be reached.",
  );
  expect(button("Sign in")).toBeEnabled();
  vi.useRealTimers();
});

test("a link refused because sign-ups are off says it is by invitation", async () => {
  await askForRefusedLink("signup_disabled");
});

test("signed in already, a refused account is said not to be invited", async () => {
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", `/sign-in?${REFUSED}`);
  open();
  await says("That account is not invited. You are already signed in.");
});

test("a code that did not sign in names no link where none is offered", async () => {
  history.replaceState(null, "", "/sign-in?code=spent");
  passwordAlone();
  await says("Sign-in did not work. Try again.");
  expect(document.body.textContent).not.toMatch(/link/);
});

test.each(["google", "email"])(
  "with %s, a DeepSeek build shows the agreement too",
  (way) => {
    vi.stubEnv("VITE_SIGN_IN", way);
    vi.stubEnv("VITE_AI_PROVIDER", "deepseek");
    open();
    screen.getByText(/^By signing in you agree .* DeepSeek in China/);
  },
);

test("the provider is read without its spaces and capitals", () => {
  vi.stubEnv("VITE_AI_PROVIDER", " DeepSeek ");
  passwordAlone();
  screen.getByText(/^By signing in you agree .* DeepSeek in China/);
  click("Privacy details");
  expect(screen.getByRole("dialog")).toHaveTextContent(
    "Our AI feedback is written by DeepSeek's AI",
  );
});

test("signed in, without Google, a refusal does not name it", async () => {
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", "/sign-in#error=access_denied");
  passwordAlone();
  await says("That sign-in did not work. You are already signed in.");
  expect(document.body.textContent).not.toMatch(/Google/);
});

// docs/account.md §9, decisions 8 and 9: whose AI is named, in either build.
test.each([
  ["", "Anthropic keeps requests", "delete their copies on their own schedule"],
  [
    "deepseek",
    "What it receives goes to China. DeepSeek may keep it",
    "under their own rules",
  ],
])("VITE_AI_PROVIDER %j", (provider, processing, deletion) => {
  vi.stubEnv("VITE_AI_PROVIDER", provider);
  passwordAlone();
  const agreed =
    "By signing in you agree that what you say or write in the AI features is sent to DeepSeek in China, which may keep it.";
  expect(document.body.textContent.includes(agreed)).toBe(
    provider === "deepseek",
  );
  click("Privacy details");
  const sheet = screen.getByRole("dialog", { name: "What we store" });
  expect(sheet).toHaveTextContent(processing);
  expect(sheet).toHaveTextContent(deletion);
  // Who carries the data is said of the published build alone.
  const hosting =
    "Hosting: Cloudflare serves the app and Render runs its server, so what you send to that server passes through them.";
  expect(sheet.textContent.includes(hosting)).toBe(provider === "deepseek");
  if (provider === "deepseek")
    expect(document.body.textContent).not.toMatch(/Anthropic|Claude/);
});
