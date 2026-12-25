// The bare sign-in and onboarding screens: docs/account.md.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { onboarded, setUpShell } from "./data/test-shell";

const shell = setUpShell("screens");
const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => {
  fireEvent.click(button(name));
};
const type = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const says = (text: RegExp) => screen.findByText(text);
const connection = (online: boolean) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  act(() => {
    dispatchEvent(new Event(online ? "online" : "offline"));
  });
};
const askForLink = () => {
  type("Email address", "test@example.com");
  click("Email me a sign-in link");
};
const welcome = async () => {
  await signIn(shell.client, shell.me);
  render(<App />);
  await screen.findByRole("heading", { name: "Welcome" });
};

test("an email link needs no Google account", async () => {
  render(<App />);
  askForLink();
  await says(/in this browser/);
  const heading = screen.getByRole("heading", { name: "Check your inbox" });
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(heading);
  });
  expect(document.title).toBe("Check your inbox · Learn Chinese");
  click("Use another email");
  expect(screen.getByLabelText("Email address")).toBeInTheDocument();
});

test("a second tap sends no second link", async () => {
  render(<App />);
  shell.server.state.linkHeld = new Promise(() => undefined);
  askForLink();
  expect(button("Email me a sign-in link")).toBeDisabled();
  expect(button("Continue with Google")).toBeDisabled();
  await act(() => Promise.resolve());
});

test.each([
  [429, "over_email_send_rate_limit", /Too many links/],
  [400, "email_address_invalid", /was not accepted/],
  [500, "unexpected_failure", /could not be sent/],
])("a link refused with %i %s says why", async (status, code, text) => {
  shell.server.state.noLink = { status, code };
  render(<App />);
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
  render(<App />);
  click("Continue with Google");
  await says(/Google sign-in did not start/);
});

test("offline, neither way in is offered", async () => {
  render(<App />);
  connection(false);
  expect(await screen.findByRole("status")).toHaveTextContent("You're offline");
  expect(button("Continue with Google")).toBeDisabled();
  expect(button("Email me a sign-in link")).toBeDisabled();
  connection(true);
  await vi.waitFor(() => {
    expect(button("Continue with Google")).toBeEnabled();
  });
});

test("an expired link is explained", () => {
  history.replaceState(null, "", "/sign-in#error_code=otp_expired&error=x");
  render(<App />);
  expect(screen.getByRole("alert")).toHaveTextContent("has expired");
});

// docs/contracts/app.md, Screens.
test("a message that comes with the screen keeps the focus", () => {
  history.replaceState(null, "", "/sign-in#error_code=otp_expired&error=x");
  render(<App />);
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
  render(<App />);
  expect(document.activeElement).toBe(screen.getByRole("alert"));
  expect(document.title).toBe("Sign-in link · Learn Chinese");
  // Nothing on this screen can ask for another link.
  expect(screen.getByRole("alert")).toHaveTextContent(
    `${said} You are already signed in.`,
  );
  screen.getByRole("heading", { level: 1 });
  fireEvent.click(screen.getByRole("link", { name: "Continue to the app" }));
  await screen.findByRole("button", { name: "Profile" });
});

test("a link from another browser is explained", async () => {
  history.replaceState(null, "", "/sign-in?code=code-someone");
  shell.restart();
  render(<App />);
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
  await screen.findByRole("button", { name: "Profile" });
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
  await screen.findByRole("button", { name: "Profile" });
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
