// Deleting the account: docs/account.md §3.4 and §8.

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { BrowserRouter, Navigate, useLocation, useRoutes } from "react-router";
import { beforeEach, expect, test, vi, type MockInstance } from "vitest";
import { api, ApiError } from "../../data/api";
import { signOut } from "../../data/account";
import { expireSession, signIn } from "../../data/fake-supabase";
import { useUserId } from "../../data/functions";
import { WAKING } from "../../data/open";
import {
  currentFarewell,
  currentUserId,
  sayFarewell,
  SEEN_AFTER_MS,
} from "../../data/learner";
import { storedUserId } from "../../data/supabase";
import { onboarded, setUpShell, stored } from "../../data/test-shell";
import { standInForDialog } from "../../ui/test-dialog";
import { DeletionNotice } from "./DeletionNotice";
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
  return (
    <>
      {userId === null && pathname !== "/sign-in" ? (
        <Navigate to="/sign-in" replace />
      ) : (
        screens
      )}
      <DeletionNotice />
    </>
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
// The same, for one that then fails.
function heldFailure() {
  let fail: () => void = () => undefined;
  server(
    () =>
      new Promise((_, refuseIt) => {
        fail = () => {
          refuseIt(new ApiError("provider_unavailable"));
        };
      }),
  );
  return () => {
    fail();
  };
}
const done = () => Promise.resolve();
const lost = () => Promise.reject(new ApiError("provider_unavailable"));
const refused = () => Promise.reject(new ApiError("not_signed_in"));

const minuteOn = () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + SEEN_AFTER_MS);
};
// Its database is off the device.
const gone = (id: string) =>
  vi.waitFor(async () => {
    expect(await stored()).not.toContain(`learner:${id}`);
  });
// The token has run out, and the server renews it no more.
async function refuse() {
  shell.server.state.revoked = true;
  expireSession(shell.me);
  await act(async () => {
    await shell.client.auth.getSession();
  });
}

async function dialog(...before: string[]) {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  const [first = "/profile", ...then] = before;
  show(first);
  for (const path of then)
    act(() => {
      history.pushState({ idx: 1 }, "", path);
      dispatchEvent(new PopStateEvent("popstate"));
    });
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
  // Once said it is forgotten.
  await vi.waitFor(() => {
    expect(sessionStorage).toHaveLength(0);
  });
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
  await vi.waitFor(async () => {
    expect(await stored()).toContain("learner:somebody-else");
  });
  answer();
  await gone(shell.me);
  expect(currentUserId()).toBe("somebody-else");
  expect(await stored()).toContain("learner:somebody-else");
  expect(sessionStorage).toHaveLength(0);
});

test("a session refused while it is asked leaves nothing behind", async () => {
  const answer = held();
  await dialog();
  type("DELETE");
  await confirm();
  await refuse();
  await gone(shell.me);
  answer();
  await screen.findByText(/have been deleted/);
});

test("signed out meanwhile still counts as deleted", async () => {
  const answer = held();
  await dialog();
  type("DELETE");
  await confirm();
  await act(() => signOut());
  await screen.findByLabelText("Email address");
  answer();
  expect(await screen.findByText(/have been deleted/)).toBeInTheDocument();
});

test("the next to sign in is not told", async () => {
  server(done);
  await dialog();
  type("DELETE");
  await confirm();
  await screen.findByText(/have been deleted/);
  await signIn(shell.client, "somebody-else");
  await act(() => signOut());
  await screen.findByLabelText("Email address");
  expect(screen.queryByText(/have been deleted/)).toBeNull();
});

// Deleted on the server, perhaps, and then the session cannot be renewed.
test("a lost answer and then a refused session say so, and wipe", async () => {
  server(lost);
  await dialog();
  type("DELETE");
  await confirm();
  await screen.findByRole("alert");
  await refuse();
  expect(
    await screen.findByText(/could not confirm that your account was deleted/),
  ).toHaveTextContent("Sign in again to check.");
  await gone(shell.me);
});

test("the same when the app was closed before the answer came", async () => {
  held();
  await dialog();
  type("DELETE");
  await confirm();
  cleanup();
  shell.server.state.revoked = true;
  expireSession(shell.me);
  shell.restart();
  show("/profile");
  expect(
    await screen.findByText(/could not confirm that your account was deleted/),
  ).toBeInTheDocument();
  await gone(shell.me);
});

test("an account seen to be there afterwards is not wiped for it", async () => {
  server(lost);
  await dialog();
  type("DELETE");
  await confirm();
  await screen.findByRole("alert");
  // Its profile is read again, as when the connection returns a minute on.
  minuteOn();
  connection(true);
  await vi.waitFor(() => {
    expect(
      localStorage.getItem("chinese-learning-app.deletion-asked"),
    ).toBeNull();
  });
  await refuse();
  await screen.findByLabelText("Email address");
  expect(screen.queryByText(/could not confirm/)).toBeNull();
  expect(await stored()).toContain(`learner:${shell.me}`);
});

test("Back closes the dialog, and a failure is told where the learner is", async () => {
  const fail = heldFailure();
  await dialog("/", "/profile");
  type("DELETE");
  await confirm();
  act(() => {
    history.back();
  });
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  fail();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "We could not confirm that your account was deleted.",
  );
  click("Dismiss");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("opened again while the request is on its way, it is still busy", async () => {
  const answer = held();
  await dialog();
  type("DELETE");
  await confirm();
  cleanup();
  show("/profile");
  fireEvent.click(
    await screen.findByRole("button", { name: "Delete account" }),
  );
  expect(button("Cancel")).toBeDisabled();
  answer();
  await screen.findByText(/have been deleted/);
  expect(asked).toHaveBeenCalledTimes(1);
});

test("another who takes over is told nothing, and the copy is kept", async () => {
  server(lost);
  await dialog();
  type("DELETE");
  await confirm();
  await screen.findByRole("alert");
  // As a sign-in link opened in another tab does: nobody signs out first.
  await signIn(shell.client, "somebody-else");
  await vi.waitFor(async () => {
    expect(await stored()).toContain("learner:somebody-else");
  });
  await act(() => signOut());
  await screen.findByLabelText("Email address");
  // And at the next start, with nobody signed in.
  shell.restart();
  expect(currentFarewell()).toBeNull();
  expect(localStorage.getItem("chinese-learning-app.deletion-asked")).toContain(
    shell.me,
  );
  expect(await stored()).toContain(`learner:${shell.me}`);
});

test("a read soon after asking does not drop the note", async () => {
  held();
  await dialog();
  type("DELETE");
  await confirm();
  cleanup();
  const reads = shell.server.calls.length;
  shell.restart();
  await vi.waitFor(() => {
    expect(shell.server.calls.length).toBeGreaterThan(reads);
  });
  await refuse();
  await gone(shell.me);
});

test("the word is taken in full-width letters too", async () => {
  server(done);
  await dialog();
  type("ＤＥＬＥＴＥ");
  expect(button("Delete forever")).toBeEnabled();
});

test("sign-in says nothing about deleting by itself", () => {
  show("/sign-in");
  expect(screen.queryByText(/deleted/)).toBeNull();
});

// Should it still be unsaid when somebody signs in.
test("signing in forgets what was to be said", async () => {
  sayFarewell("deleted");
  await signIn(shell.client, shell.me);
  expect(currentFarewell()).toBeNull();
});

test("an account still there at the next start loses the note", async () => {
  held();
  await dialog();
  type("DELETE");
  await confirm();
  cleanup();
  minuteOn();
  shell.restart();
  await vi.waitFor(() => {
    expect(
      localStorage.getItem("chinese-learning-app.deletion-asked"),
    ).toBeNull();
  });
});

// The next read of the profile waits until the returned function is called.
function holdProfile() {
  const real = globalThis.fetch;
  let release: () => void = () => undefined;
  const released = new Promise<void>((done) => {
    release = done;
  });
  const asked = vi.fn();
  vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
    const request = new Request(...args);
    if (new URL(request.url).pathname.endsWith("/profiles")) {
      asked();
      await released;
    }
    return real(request);
  });
  return { asked, release };
}
const noted = () => localStorage.getItem("chinese-learning-app.deletion-asked");

async function unanswered() {
  server(lost);
  await dialog();
  type("DELETE");
  await confirm();
  await screen.findByRole("alert");
}

// The server may delete after such a read was made.
test("a read begun soon after asking says nothing, however late it ends", async () => {
  await unanswered();
  const read = holdProfile();
  connection(true);
  await vi.waitFor(() => {
    expect(read.asked).toHaveBeenCalled();
  });
  minuteOn();
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    display_name: "Bea",
  });
  read.release();
  await screen.findByText("Bea");
  expect(noted()).toContain(shell.me);
});

// A deleted account reads as no profile, while its token lasts.
test("a read that finds no profile keeps the note", async () => {
  await unanswered();
  minuteOn();
  shell.server.profiles.delete(shell.me);
  connection(true);
  await vi.waitFor(() => {
    expect(screen.queryByText("Ana")).toBeNull();
  });
  expect(noted()).toContain(shell.me);
});

test("another whose session this tab has not heard of stays signed in", async () => {
  const answer = held();
  await dialog();
  type("DELETE");
  await confirm();
  // Written by another tab: no event of it has arrived here.
  expireSession("somebody-else");
  answer();
  await gone(shell.me);
  expect(storedUserId()).toBe("somebody-else");
  expect(currentFarewell()).toBeNull();
  expect(shell.server.ended).toEqual([]);
});

// The dialog's, and no other.
const toldOnce = () => {
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
};
const heading = () => screen.getByRole("heading", { level: 1 });

test("while the dialog tells it there is no notice, and Cancel drops it", async () => {
  await unanswered();
  toldOnce();
  click("Cancel");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("the notice takes the focus, and Dismiss gives it to the heading", async () => {
  await noticeOnProfile();
  await screen.findByText("Delete account");
  click("Dismiss");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(heading()).toHaveFocus();
});

// A lost answer, told by the notice: the dialog went with its screen.
async function noticeOnProfile() {
  await unanswered();
  cleanup();
  show("/profile");
  const notice = await screen.findByRole("alert");
  await vi.waitFor(() => {
    expect(notice).toHaveFocus();
  });
}

// Signs the learner out and in again, as from another tab.
async function again() {
  await act(() => signOut());
  await screen.findByLabelText("Email address");
  await signIn(shell.client, shell.me);
  show("/profile");
  await screen.findByText("Delete account");
}

test("a notice is not said again at the next sign-in", async () => {
  await unanswered();
  await again();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("nor is one that failed after the learner signed out", async () => {
  const fail = heldFailure();
  await dialog();
  type("DELETE");
  await confirm();
  await act(() => signOut());
  await screen.findByLabelText("Email address");
  fail();
  await signIn(shell.client, shell.me);
  cleanup();
  show("/profile");
  await screen.findByText("Delete account");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a screen come to afterwards still takes the focus", async () => {
  await noticeOnProfile();
  fireEvent.click(await screen.findByRole("link", { name: "Change level" }));
  await vi.waitFor(() => {
    expect(heading()).toHaveFocus();
  });
});

test("an answer for one account leaves another's request alone", async () => {
  const answers: (() => void)[] = [];
  const wait = () =>
    new Promise<void>((give) => {
      answers.push(give);
    });
  server(wait, wait);
  await dialog();
  type("DELETE");
  await confirm();
  shell.server.profiles.set("somebody-else", onboarded());
  await signIn(shell.client, "somebody-else");
  cleanup();
  show("/profile");
  fireEvent.click(
    await screen.findByRole("button", { name: "Delete account" }),
  );
  type("DELETE");
  await confirm();
  answers[0]?.();
  await gone(shell.me);
  await act(() => new Promise((done) => setImmediate(done)));
  expect(button("Cancel")).toBeDisabled();
});

// docs/contracts/app.md, A server that sleeps.
test("while the server wakes, the dialog says so", async () => {
  const answer = held();
  await dialog();
  vi.stubEnv("VITE_API_URL", "https://asleep.test");
  const others = fetch;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) =>
    new Request(input, init).url.startsWith("https://asleep.test")
      ? new Promise(() => undefined)
      : others(input, init),
  );
  type("DELETE");
  expect(screen.queryByText(WAKING)).toBeNull();
  await confirm();
  expect(
    await screen.findByText(WAKING, undefined, { timeout: 5000 }),
  ).toHaveAttribute("role", "status");
  answer();
  await screen.findByLabelText("Email address");
});
