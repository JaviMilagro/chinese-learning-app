// Sign-in and onboarding: docs/account.md.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { signIn } from "../../data/fake-supabase";
import { onboarded, setUpShell } from "../../data/test-shell";
import { standInForDialog } from "../../ui/test-dialog";
import { onboardingRoutes, signInRoutes } from "./routes";
import { button, click, connection } from "./testing";

const shell = setUpShell("screens");
standInForDialog();
beforeEach(() => {
  history.replaceState(null, "", "/sign-in");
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
const says = (text: RegExp) => screen.findByText(text);
const heading = (name: string) => screen.findByRole("heading", { name });
const askForLink = () => {
  type("Email address", "test@example.com");
  click("Email me a sign-in link");
};
const welcome = async () => {
  history.replaceState(null, "", "/onboarding");
  await signIn(shell.client, shell.me);
  open();
  await screen.findByRole("heading", { name: "Welcome" });
};

test("an email link needs no Google account", async () => {
  open();
  askForLink();
  await says(/in this browser/);
  const title = screen.getByRole("heading", { name: "Check your inbox" });
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(title);
  });
  expect(document.title).toBe("Check your inbox · Learn Chinese");
  click("Use another method");
  expect(screen.getByLabelText("Email address")).toBeInTheDocument();
});

test("a second tap sends no second link", async () => {
  open();
  shell.server.state.linkHeld = new Promise(() => undefined);
  askForLink();
  expect(button("Email me a sign-in link")).toBeDisabled();
  expect(button("Continue with Google")).toBeDisabled();
  await act(() => Promise.resolve());
});

// The inbox, once its own effects have run: its countdown and its watch on the
// connection start with the one that moves the focus.
const arrived = () =>
  vi.waitFor(() => {
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Check your inbox" }),
    );
  });
// A link sent, under a clock the test moves.
const inbox = async (address = "test@example.com") => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  open();
  type("Email address", address);
  click("Email me a sign-in link");
  await arrived();
};
const aMinuteOn = () => {
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
};

// docs/account.md, edge cases: resend, after a wait.
test("a link can be asked for again after a minute", async () => {
  // Its own address: an earlier test's request may still arrive.
  await inbox("again@example.com");
  expect(button("Resend in 60 s")).toHaveAttribute("aria-disabled", "true");
  act(() => {
    vi.advanceTimersByTime(59_000);
  });
  expect(button("Resend in 1 s")).toHaveAttribute("aria-disabled", "true");
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  click("Resend link");
  await says(/Link sent again/);
  expect(
    shell.server.emails.filter(({ email }) => email === "again@example.com"),
  ).toHaveLength(2);
  expect(button(/Resend in/)).toHaveAttribute("aria-disabled", "true");
});

test("a second link that is refused says why", async () => {
  await inbox();
  aMinuteOn();
  shell.server.state.noLink = { status: 429, code: "x" };
  click("Resend link");
  await says(/Too many links/);
});

test("a second tap on Resend sends one link, and hides the last outcome", async () => {
  const send = vi.spyOn(shell.client.auth, "signInWithOtp");
  await inbox();
  aMinuteOn();
  click("Resend link");
  const sent = await says(/Link sent again/);
  // By keyboard too: the focus is on what was said, not lost.
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(sent);
  });
  aMinuteOn();
  shell.server.state.linkHeld = new Promise(() => undefined);
  send.mockClear();
  click("Resend link");
  expect(screen.queryByText(/Link sent again/)).toBeNull();
  click("Resend link");
  await vi.waitFor(() => {
    expect(send).toHaveBeenCalledTimes(1);
  });
});

// docs/account.md §8, Offline.
test("offline after sending, it says why no link can be asked for", async () => {
  const send = vi.spyOn(shell.client.auth, "signInWithOtp");
  await inbox();
  aMinuteOn();
  send.mockClear();
  connection(false);
  expect(screen.getByRole("status")).toHaveTextContent("You're offline");
  expect(button("Resend link")).toHaveAttribute("aria-disabled", "true");
  click("Resend link");
  expect(send).not.toHaveBeenCalled();
});

test("another method keeps the address, and its minute", async () => {
  const send = vi.spyOn(shell.client.auth, "signInWithOtp");
  await inbox();
  send.mockClear();
  click("Use another method");
  expect(screen.getByLabelText("Email address")).toHaveValue(
    "test@example.com",
  );
  // The same address: back to the link already sent.
  click("Email me a sign-in link");
  screen.getByRole("heading", { name: "Check your inbox" });
  expect(button(/Resend in/)).toBeInTheDocument();
  expect(send).not.toHaveBeenCalled();
  // Another may be sent at once.
  click("Use another method");
  type("Email address", "other@example.com");
  click("Email me a sign-in link");
  await says(/other@example.com/);
  expect(send).toHaveBeenCalledTimes(1);
});

// A slow connection, and a learner who does not wait for it.
test("a link that arrives after the inbox was left does not bring it back", async () => {
  const send = vi.spyOn(shell.client.auth, "signInWithOtp");
  await inbox("slow@example.com");
  aMinuteOn();
  let answer: () => void = () => undefined;
  shell.server.state.linkHeld = new Promise((done) => {
    answer = done;
  });
  send.mockClear();
  click("Resend link");
  click("Use another method");
  // Nothing else is sent while one is on its way.
  expect(button("Email me a sign-in link")).toBeDisabled();
  expect(button("Continue with Google")).toBeDisabled();
  // It says why, and only until the link has gone.
  expect(screen.getByRole("status")).toHaveTextContent("Still sending");
  type("Email address", "slow@example.com");
  answer();
  await vi.waitFor(() => {
    expect(button("Email me a sign-in link")).toBeEnabled();
  });
  screen.getByLabelText("Email address");
  expect(screen.queryByText(/Still sending/)).toBeNull();
  // It counts from when it arrived: nothing more for this address yet.
  click("Email me a sign-in link");
  await arrived();
  expect(send).toHaveBeenCalledTimes(1);
});

test("the privacy sheet stays while the link arrives behind it", async () => {
  open();
  let answer: () => void = () => undefined;
  shell.server.state.linkHeld = new Promise((done) => {
    answer = done;
  });
  askForLink();
  click("Privacy details");
  answer();
  await screen.findByRole("heading", {
    name: "Check your inbox",
    hidden: true,
  });
  await screen.findByRole("dialog", { name: "What we store" });
  click("Got it");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the same address is sent again once its minute is over", async () => {
  const send = vi.spyOn(shell.client.auth, "signInWithOtp");
  await inbox();
  click("Use another method");
  aMinuteOn();
  send.mockClear();
  click("Email me a sign-in link");
  await arrived();
  expect(send).toHaveBeenCalledTimes(1);
});

// A double tap: the second press lands on the card that has just come up.
test("a card that has just taken another's place takes no press", async () => {
  await inbox();
  fireEvent.click(button("Use another method"), { detail: 1 });
  screen.getByRole("heading", { name: "Check your inbox" });
  click("Use another method");
  fireEvent.click(button("Email me a sign-in link"), { detail: 1 });
  screen.getByLabelText("Email address");
});

test("a new link ends the message about an old one", async () => {
  history.replaceState(null, "", "/sign-in#error_code=otp_expired&error=x");
  open();
  expect(screen.getByRole("alert")).toHaveTextContent("has expired");
  askForLink();
  await says(/in this browser/);
  expect(location.hash).toBe("");
  click("Use another method");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("the app's name and the privacy line stay when a link is sent", async () => {
  await inbox();
  screen.getByRole("heading", { level: 1, name: "Learn Chinese" });
  expect(button("Privacy details")).toHaveAttribute("aria-haspopup", "dialog");
  // The sheet is not inside the small print, whose size it would take.
  click("Privacy details");
  expect(button("Privacy details").parentElement).not.toContainElement(
    screen.getByRole("dialog"),
  );
});

test("sign-in draws its own backdrop", () => {
  open();
  expect(document.querySelector('[data-rings="sign-in"]')).not.toBeNull();
});

test.each([
  [429, "over_email_send_rate_limit", /Too many links/],
  [400, "email_address_invalid", /was not accepted/],
  [500, "unexpected_failure", /could not be sent/],
])("a link refused with %i %s says why", async (status, code, text) => {
  shell.server.state.noLink = { status, code };
  open();
  askForLink();
  const first = await says(text);
  // The message can be on screen a moment before it takes the focus.
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(first);
  });
  // The same words again are a new message, so they are read again.
  click("Email me a sign-in link");
  await vi.waitFor(() => {
    expect(screen.getByText(text)).not.toBe(first);
  });
});

test("Google that does not start says so", async () => {
  vi.spyOn(shell.client.auth, "signInWithOAuth").mockRejectedValue(
    new Error("no"),
  );
  open();
  click("Continue with Google");
  await says(/Google sign-in did not start/);
});

test("offline, neither way in is offered", async () => {
  open();
  connection(false);
  expect(await screen.findByRole("status")).toHaveTextContent("You're offline");
  expect(button("Continue with Google")).toBeDisabled();
  expect(button("Email me a sign-in link")).toBeDisabled();
  connection(true);
  await vi.waitFor(() => {
    expect(button("Continue with Google")).toBeEnabled();
  });
});

// docs/account.md §9, decision 8: the approved line, whole, typed again here.
test("the line under the buttons says the approved words", () => {
  open();
  expect(button("Privacy details").parentElement?.textContent).toBe(
    "We keep only your name, email, HSK level and study progress. Privacy details",
  );
});

// docs/architecture.md, Privacy.
test("the privacy sheet says what is kept, and by whom", () => {
  open();
  click("Privacy details");
  const sheet = screen.getByRole("dialog", { name: "What we store" });
  for (const fact of [
    "email address",
    "name and picture Google sends",
    "never stores microphone audio",
    "deleted after 7 days",
    "Anthropic keeps requests to its AI model for 30 days",
    "ElevenLabs",
    "on this device",
    "from our database",
  ])
    expect(sheet).toHaveTextContent(fact);
  click("Got it");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("an expired link is explained", () => {
  history.replaceState(null, "", "/sign-in#error_code=otp_expired&error=x");
  open();
  expect(screen.getByRole("alert")).toHaveTextContent("has expired");
});

// docs/contracts/app.md, Screens.
test("a message that comes with the screen keeps the focus", () => {
  history.replaceState(null, "", "/sign-in#error_code=otp_expired&error=x");
  open();
  expect(document.activeElement).toBe(screen.getByRole("alert"));
});

test.each([
  ["error_code=otp_expired&error=x", "That sign-in link has expired."],
  ["error=access_denied", "Google sign-in was cancelled."],
  ["error=server_error", "That sign-in did not work."],
])("a bad link is explained to a signed-in learner: %s", async (hash, said) => {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", `/sign-in#${hash}`);
  open();
  expect(document.activeElement).toBe(screen.getByRole("alert"));
  expect(document.title).toBe("Sign-in link · Learn Chinese");
  // Nothing on this screen can ask for another link.
  expect(screen.getByRole("alert")).toHaveTextContent(
    `${said} You are already signed in.`,
  );
  screen.getByRole("heading", { level: 1 });
  fireEvent.click(screen.getByRole("link", { name: "Continue to the app" }));
  await heading("Home");
});

test("a link from another browser is explained", async () => {
  history.replaceState(null, "", "/sign-in?code=code-someone");
  shell.restart();
  open();
  await says(/did not work here. Open it in the browser you asked from/);
});

// docs/account.md, PO decision 2: HSK 1 to 3 at onboarding.
test("onboarding asks for a name and one of three levels", async () => {
  await welcome();
  expect(
    screen
      .getAllByRole<HTMLInputElement>("radio")
      .map((r) => r.labels?.[0]?.textContent),
  ).toEqual(["HSK 1", "HSK 2", "HSK 3"]);
  click("Start learning");
  const first = await says(/Enter a name of 1 to 40 characters/);
  // The same words again are a new message, so they are read again.
  click("Start learning");
  const second = screen.getByRole("alert");
  expect(second).not.toBe(first);
  expect(document.activeElement).toBe(second);
  type("Your name", "  Ana ");
  fireEvent.click(screen.getByRole("radio", { name: "HSK 2" }));
  click("Start learning");
  await heading("Home");
  expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(2);
  expect(shell.server.profiles.get(shell.me)?.display_name).toBe("Ana");
});

// docs/account.md §3.2: a learner who stopped half way.
test("onboarding starts with the saved name", async () => {
  shell.server.profiles.set(shell.me, { ...onboarded(), onboarded: false });
  await welcome();
  await vi.waitFor(() => {
    expect(screen.getByLabelText("Your name")).toHaveValue("Ana");
  });
});

test("a failed save says so, sends once, and can be tried again", async () => {
  await welcome();
  shell.server.state.down = true;
  type("Your name", "Ana");
  click("Start learning");
  expect(button("Start learning")).toBeDisabled();
  await says(/was not saved/);
  shell.server.state.down = false;
  click("Start learning");
  await heading("Home");
  expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(1);
});

// docs/contracts/app.md, Offline: a proxy's answer is not the database's.
test.each([
  ["PATCH", 200, ""],
  ["PATCH", 201, "[]"],
  ["POST", 200, "[{}]"],
  ["rpc", 200, ""],
])("%s answered %i %j does not finish", async (which, status, body) => {
  await welcome();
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
  await says(/was not saved/);
  expect(location.pathname).toBe("/onboarding");
});

test("onboarding needs a connection and says so", async () => {
  await welcome();
  connection(false);
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Connect to save",
  );
  expect(button("Start learning")).toBeDisabled();
  connection(true);
  await vi.waitFor(() => {
    expect(button("Start learning")).toBeEnabled();
  });
});
