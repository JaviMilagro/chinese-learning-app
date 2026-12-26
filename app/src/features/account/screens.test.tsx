// Sign-in and onboarding: docs/account.md.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import * as account from "../../data/account";
import { signIn } from "../../data/fake-supabase";
import { onboarded, setUpShell } from "../../data/test-shell";
import { standInForDialog } from "../../ui/test-dialog";
import { onboardingRoutes, signInRoutes } from "./routes";
import { button, click, connection, effects } from "./testing";

// What Google said about the learner; an email link says nothing.
const google = vi.hoisted(() => ({ givenName: "" }));
vi.mock("../../data/account", async (actual) => ({
  ...(await actual<typeof import("../../data/account")>()),
  useAuthUser: () => ({
    givenName: google.givenName,
    method: google.givenName ? "google" : "email",
  }),
}));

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
  google.givenName = "";
  history.replaceState(null, "", "/onboarding");
  await signIn(shell.client, shell.me);
  open();
  await heading("What should we call you?");
};
const levelStep = async (name = "Ana") => {
  await welcome();
  type("Display name", name);
  click("Continue");
  await heading("Where are you starting?");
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

// A link sent, and the minute after it gone by.
const inbox = async (address = "test@example.com") => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  open();
  type("Email address", address);
  click("Email me a sign-in link");
  await says(/in this browser/);
};
const aMinuteOn = async () => {
  // First the countdown's clock has to have started.
  await effects();
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
};

// docs/account.md, edge cases: resend, after a wait.
test("a link can be asked for again after a minute", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  open();
  // Its own address: an earlier test's request may still arrive.
  type("Email address", "again@example.com");
  click("Email me a sign-in link");
  await says(/in this browser/);
  expect(button("Resend link in 60 seconds")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await effects();
  act(() => {
    vi.advanceTimersByTime(59_000);
  });
  expect(button("Resend link in 1 second")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  click("Resend link");
  await says(/Link sent again/);
  expect(
    shell.server.emails.filter(({ email }) => email === "again@example.com"),
  ).toHaveLength(2);
  expect(button(/Resend link in/)).toHaveAttribute("aria-disabled", "true");
});

test("a second link that is refused says why", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  open();
  askForLink();
  await says(/in this browser/);
  await aMinuteOn();
  shell.server.state.noLink = { status: 429, code: "x" };
  click("Resend link");
  await says(/Too many links/);
});

test("a second tap on Resend sends one link, and hides the last outcome", async () => {
  const send = vi.spyOn(shell.client.auth, "signInWithOtp");
  await inbox();
  await aMinuteOn();
  click("Resend link");
  const sent = await says(/Link sent again/);
  // By keyboard too: the focus is on what was said, not lost.
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(sent);
  });
  await aMinuteOn();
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
  await aMinuteOn();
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
  expect(button(/Resend link in/)).toBeInTheDocument();
  expect(send).not.toHaveBeenCalled();
  // Another may be sent at once.
  click("Use another method");
  type("Email address", "other@example.com");
  click("Email me a sign-in link");
  await says(/other@example.com/);
  expect(send).toHaveBeenCalledTimes(1);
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
  expect(screen.getByRole("status")).toHaveTextContent("You're offline");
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

test("a name is required before going on", async () => {
  await welcome();
  expect(screen.getByText("Required")).toBeInTheDocument();
  expect(button("Enter your name to continue")).toBeDisabled();
  type("Display name", "   ");
  expect(button("Enter your name to continue")).toBeDisabled();
  type("Display name", "A".repeat(41));
  expect(button("Continue")).toBeDisabled();
  expect(screen.getByRole("alert")).toHaveTextContent("Enter 1–40 characters");
  click("Clear name");
  expect(screen.getByLabelText("Display name")).toHaveValue("");
  expect(document.activeElement).toBe(screen.getByLabelText("Display name"));
});

test("the name from Google is filled in and can be edited", async () => {
  history.replaceState(null, "", "/onboarding");
  google.givenName = "Maya";
  await signIn(shell.client, shell.me);
  open();
  await heading("What should we call you?");
  expect(screen.getByLabelText("Display name")).toHaveValue("Maya");
  expect(screen.getByText("From Google")).toBeInTheDocument();
  type("Display name", "May");
  expect(screen.getByText("Edited")).toBeInTheDocument();
});

test("a second press saves once", async () => {
  const names = vi.spyOn(account, "saveName");
  const finishes = vi.spyOn(account, "completeOnboarding");
  await welcome();
  type("Display name", "Ana");
  click("Continue");
  click("Continue");
  await heading("Where are you starting?");
  expect(names).toHaveBeenCalledTimes(1);
  click("Start learning at HSK 1");
  click("Start learning at HSK 1");
  await heading("Home");
  expect(finishes).toHaveBeenCalledTimes(1);
});

test("offline, sending the name's form saves nothing", async () => {
  const names = vi.spyOn(account, "saveName");
  await welcome();
  type("Display name", "Ana");
  connection(false);
  fireEvent.submit(button("Continue"));
  expect(names).not.toHaveBeenCalled();
});

test("onboarding draws its own backdrop", async () => {
  await welcome();
  expect(document.querySelector('[data-rings="onboarding"]')).not.toBeNull();
});

// docs/account.md §8: a pasted name.
test("a tab in the name counts as a space", async () => {
  await levelStep("Ana\tMaría");
  click("Start learning at HSK 1");
  await heading("Home");
  expect(shell.server.profiles.get(shell.me)?.display_name).toBe("Ana María");
});

// docs/account.md, PO decision 2: HSK 1 to 3 at onboarding.
test("onboarding asks for a name, then one of three levels", async () => {
  await levelStep("  Ana ");
  expect(
    screen
      .getAllByRole<HTMLInputElement>("radio")
      .map((r) => r.labels?.[0]?.textContent),
  ).toEqual(["HSK 1", "HSK 2", "HSK 3"]);
  expect(screen.getByText("HSK 4 and above · Coming later")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "HSK 2" }));
  // docs/account.md §6: its band, count, summary and three words.
  const card = screen.getByRole("region", { name: "HSK 2" });
  expect(card).toHaveTextContent("Elementary · 504 words");
  expect(card).toHaveTextContent("daily routines");
  for (const word of ["旅游", "准备", "希望"])
    expect(card).toHaveTextContent(word);
  click("Start learning at HSK 2");
  await heading("Home");
  expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(2);
  expect(shell.server.profiles.get(shell.me)?.display_name).toBe("Ana");
});

// docs/account.md §3.2 and §8: a learner who stopped half way.
test("onboarding resumes where the learner stopped", async () => {
  shell.server.profiles.set(shell.me, { ...onboarded(), onboarded: false });
  history.replaceState(null, "", "/onboarding");
  await signIn(shell.client, shell.me);
  open();
  await heading("Where are you starting?");
  click("Back to your name");
  await heading("What should we call you?");
  expect(screen.getByLabelText("Display name")).toHaveValue("Ana");
});

test("the level step without a name leads to the name", async () => {
  history.replaceState(null, "", "/onboarding?step=level");
  await signIn(shell.client, shell.me);
  open();
  await heading("What should we call you?");
});

// design/Onboarding: Back leads to sign-in.
test("back from the first step signs out", async () => {
  await welcome();
  click("Back to sign-in");
  await vi.waitFor(() => {
    expect(shell.server.ended).toContain(shell.me);
  });
});

test("a failed name save says so, sends once, and can be tried again", async () => {
  await welcome();
  shell.server.state.down = true;
  type("Display name", "Ana");
  click("Continue");
  expect(button("Continue")).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("status")).toHaveTextContent("Saving");
  await says(/name was not saved/);
  shell.server.state.down = false;
  click("Continue");
  // Not the last failure while another try is on its way.
  expect(screen.queryByText(/name was not saved/)).toBeNull();
  await heading("Where are you starting?");
});

test("a failed finish says so, sends once, and can be tried again", async () => {
  await levelStep();
  shell.server.state.down = true;
  click("Start learning at HSK 1");
  expect(button("Start learning at HSK 1")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await says(/profile was not saved/);
  shell.server.state.down = false;
  click("Start learning at HSK 1");
  expect(screen.queryByText(/profile was not saved/)).toBeNull();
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
  await levelStep();
  // The name is inserted only when there is no row to rename.
  if (which === "POST") shell.server.profiles.delete(shell.me);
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
  click("Start learning at HSK 1");
  await says(/was not saved/);
  expect(location.pathname).toBe("/onboarding");
});

test("onboarding needs a connection and says so", async () => {
  await welcome();
  type("Display name", "Ana");
  connection(false);
  expect(screen.getByRole("status")).toHaveTextContent("Connect to save");
  expect(button("Continue")).toBeDisabled();
  connection(true);
  await vi.waitFor(() => {
    expect(button("Continue")).toBeEnabled();
  });
  click("Continue");
  await heading("Where are you starting?");
  connection(false);
  expect(screen.getByRole("status")).toHaveTextContent("Connect to save");
  expect(button("Start learning at HSK 1")).toBeDisabled();
});
