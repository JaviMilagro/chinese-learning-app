// Deleting the account: docs/account.md §3.4 and §8.

import { fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, Navigate, useLocation, useRoutes } from "react-router";
import { beforeEach, expect, test, vi, type MockInstance } from "vitest";
import { api, ApiError } from "../../data/api";
import { signIn } from "../../data/fake-supabase";
import { useUserId } from "../../data/functions";
import { currentUserId } from "../../data/learner";
import { onboarded, setUpShell } from "../../data/test-shell";
import { standInForDialog } from "../../ui/test-dialog";
import { profileRoutes } from "./profileRoutes";
import { signInRoutes } from "./routes";
import { button, click, connection, later } from "./testing";

const shell = setUpShell("delete");
standInForDialog();
beforeEach(() => {
  sessionStorage.clear();
});

// As the app's guard does: with nobody signed in, only sign-in is shown.
function Screens() {
  const screens = useRoutes([...profileRoutes, ...signInRoutes]);
  const userId = useUserId();
  const { pathname } = useLocation();
  return userId === null && pathname !== "/sign-in" ? (
    <Navigate to="/sign-in" replace />
  ) : (
    screens
  );
}
const show = (path: string) => {
  history.replaceState(null, "", path);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
};

// What the call to the server does, in turn; the last one stays. The request
// itself is data/api.test.ts's.
let asked: MockInstance<typeof api.deleteAccount>;
function server(...answers: (() => Promise<void>)[]) {
  asked.mockImplementation(() => {
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    return answer?.() ?? Promise.reject(new Error("no answer"));
  });
}
beforeEach(() => {
  asked = vi.spyOn(api, "deleteAccount");
});
// A request still on its way, until the returned function is called.
function held() {
  let answer: () => void = () => undefined;
  server(
    () =>
      new Promise((give) => {
        answer = () => {
          give();
        };
      }),
  );
  return () => {
    answer();
  };
}
const done = () => Promise.resolve();
const lost = () => Promise.reject(new ApiError("provider_unavailable"));
const refused = () => Promise.reject(new ApiError("not_signed_in"));

async function dialog() {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  show("/profile");
  fireEvent.click(
    await screen.findByRole("button", { name: "Delete account" }),
  );
}
const type = (value: string) => {
  fireEvent.change(screen.getByLabelText(/to confirm/), { target: { value } });
};
const confirm = async (name = "Delete forever") => {
  await later();
  click(name);
};

test("nothing is deleted until the word is typed", async () => {
  server(done);
  await dialog();
  expect(screen.getByText("This cannot be undone")).toBeInTheDocument();
  expect(button("Delete forever")).toBeDisabled();
  type("DELET");
  expect(button("Delete forever")).toBeDisabled();
  type(" delete ");
  expect(button("Delete forever")).toBeEnabled();
  click("Cancel");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(asked).not.toHaveBeenCalled();
});

test("a deleted account is signed out, and sign-in says so once", async () => {
  server(done);
  await dialog();
  type("DELETE");
  await confirm();
  expect(
    await screen.findByText(
      "Your account and learning data have been deleted.",
    ),
  ).toBeInTheDocument();
  expect(asked).toHaveBeenCalledTimes(1);
  expect(currentUserId()).toBeNull();
  expect(sessionStorage).toHaveLength(0);
});

test("a second press asks once", async () => {
  const answer = held();
  await dialog();
  type("DELETE");
  await confirm();
  fireEvent.click(button("Delete forever"));
  answer();
  await screen.findByLabelText("Email address");
  expect(asked).toHaveBeenCalledTimes(1);
});

// The answer can be lost after the account is gone.
test("with no answer it does not say it failed, and can be tried again", async () => {
  server(lost, done);
  await dialog();
  type("DELETE");
  await confirm();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "We could not confirm that your account was deleted. Try again.",
  );
  expect(currentUserId()).toBe(shell.me);
  expect(sessionStorage).toHaveLength(0);
  await confirm("Retry");
  await screen.findByText(/have been deleted/);
});

test("a sign-in that has ended is told apart", async () => {
  server(refused);
  await dialog();
  type("DELETE");
  await confirm();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "we cannot tell whether your account was deleted",
  );
});

test("with no connection it cannot be asked for", async () => {
  server(done);
  await dialog();
  type("DELETE");
  connection(false);
  expect(button("Delete forever")).toBeDisabled();
  expect(
    screen.getByText(/Connect to the internet to permanently delete/),
  ).toBeInTheDocument();
});

test("somebody who signed in meanwhile stays signed in", async () => {
  const answer = held();
  await dialog();
  type("DELETE");
  await confirm();
  await vi.waitFor(() => {
    expect(asked).toHaveBeenCalled();
  });
  await signIn(shell.client, "somebody-else");
  answer();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(currentUserId()).toBe("somebody-else");
  expect(sessionStorage).toHaveLength(0);
});

test("sign-in says nothing about deleting by itself", () => {
  show("/sign-in");
  expect(screen.queryByText(/deleted/)).toBeNull();
});
