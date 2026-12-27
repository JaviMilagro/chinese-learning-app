// A screen that throws (docs/contracts/app.md, Screens).

import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { setLevel, useExamSession, useProfile } from "./data/functions";
import { currentLearner } from "./data/learner";
import { onboarded, pressReload, setUpShell } from "./data/test-shell";
import { logCrash } from "./ui/logCrash";

const SAID = "我的秘密";
// A screen that throws, with a learner's words in its error.
vi.mock("./features/vocabulary/routes", () => {
  const Broken = () => {
    throw new TypeError(`cannot read ${SAID}`);
  };
  return {
    vocabularyRoutes: [{ path: "/vocabulary", element: <Broken /> }],
  };
});
// A screen that throws what is no error.
vi.mock("./features/listening/routes", () => {
  const Broken = () => {
    throw SAID as unknown as Error;
  };
  return {
    listeningRoutes: [{ path: "/listening", element: <Broken /> }],
  };
});
// Screens whose file is gone, as after a new version.
vi.mock("./features/writing/routes", () => {
  throw new TypeError("Failed to fetch dynamically imported module");
});

const shell = setUpShell("safety");

beforeEach(() => {
  shell.server.profiles.set(shell.me, onboarded());
});

function openAt(path: string) {
  history.replaceState(null, "", path);
  render(<App />, { onCaughtError: logCrash });
}
// The focus moves to the heading just after it shows.
const crashed = async () => {
  const heading = await screen.findByRole(
    "heading",
    { name: "Something went wrong." },
    { timeout: 4000 },
  );
  await vi.waitFor(() => {
    expect(heading).toHaveFocus();
  });
  return heading;
};

test.each(["/vocabulary", "/writing"])(
  "%s crashing shows the error screen, and no word of the error",
  async (path) => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    await signIn(shell.client, shell.me);
    openAt(path);
    expect(await crashed()).toHaveFocus();
    expect(document.title).toBe("Something went wrong · Learn Chinese");
    expect(screen.getByRole("main").textContent).toBe(
      "Something went wrong.ReloadGo to Home",
    );
    expect(screen.getByRole("link", { name: "Go to Home" })).toHaveAttribute(
      "href",
      "/",
    );
    const reload = pressReload();
    expect(reload).toHaveBeenCalledOnce();
    // One line, with no more of the error than its name.
    expect(logged.mock.calls).toEqual([
      [expect.stringMatching(/^A screen crashed: \w*Error$/)],
    ]);
  },
);

test("a thrown string leaves the one line, without the string", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  await signIn(shell.client, shell.me);
  openAt("/listening");
  await crashed();
  expect(document.body).not.toHaveTextContent(SAID);
  expect(logged.mock.calls).toEqual([["A screen crashed: string"]]);
});

const home = () => screen.findByText("Ana", undefined, { timeout: 4000 });

test.each([
  [
    "Back",
    () => {
      history.back();
    },
    () => {
      history.forward();
    },
  ],
  [
    "Go to Home",
    () => {
      fireEvent.click(screen.getByRole("link", { name: "Go to Home" }));
    },
    () => {
      history.back();
    },
  ],
])(
  "%s leaves the error screen without loading the page",
  async (_, leave, again) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await signIn(shell.client, shell.me);
    history.replaceState(null, "", "/");
    history.pushState(null, "", "/vocabulary");
    render(<App />, { onCaughtError: logCrash });
    await crashed();
    leave();
    expect(await home()).toBeInTheDocument();
    expect(location.pathname).toBe("/");
    expect(screen.queryByText("Something went wrong.")).toBeNull();
    // A screen that throws again brings it back.
    again();
    expect(await crashed()).toHaveFocus();
  },
);

test("from Home itself, Go to Home adds no entry", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await signIn(shell.client, shell.me);
  openAt("/vocabulary");
  await crashed();
  // The address can be Home's while the error screen stands.
  history.replaceState(null, "", "/");
  // Not the history's length, which an earlier test's forward entry hides.
  const added = vi.spyOn(history, "pushState");
  fireEvent.click(screen.getByRole("link", { name: "Go to Home" }));
  expect(await home()).toBeInTheDocument();
  expect(added).not.toHaveBeenCalled();
});

test("a click for a new tab is left to the browser", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await signIn(shell.client, shell.me);
  openAt("/vocabulary");
  await crashed();
  const link = screen.getByRole("link", { name: "Go to Home" });
  expect(fireEvent.click(link, { ctrlKey: true })).toBe(true);
  expect(location.pathname).toBe("/vocabulary");
});

test("what waits to be sent and a mock under way survive a crash", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await signIn(shell.client, shell.me);
  const session = { formId: "hsk2-mini-1", answers: { one: "B" } };
  const before = renderHook(() => ({
    exam: useExamSession(),
    profile: useProfile(),
  }));
  // A level can be picked once the profile says which are open.
  await vi.waitFor(() => {
    expect(before.result.current.profile).toBeTruthy();
    expect(before.result.current.exam[0]).toBeNull();
  });
  shell.server.state.offline = true;
  await act(() => setLevel(3));
  await act(() => before.result.current.exam[1](session));
  before.unmount();

  openAt("/vocabulary");
  await crashed();
  // As the reload does.
  shell.restart();
  await vi.waitFor(async () => {
    const { outbox } = await currentLearner();
    const { unsent, exam } = await outbox.snapshot();
    expect(unsent.map((write) => write.fn)).toEqual(["set_level"]);
    expect(JSON.parse(exam ?? "null")).toEqual(session);
  });
});
