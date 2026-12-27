// A screen that throws (docs/contracts/app.md, Screens).

import { act, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { setLevel, useExamSession } from "./data/functions";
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
const crashed = () =>
  screen.findByRole(
    "heading",
    { name: "Something went wrong." },
    { timeout: 4000 },
  );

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

test("what waits to be sent and a mock under way survive a crash", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await signIn(shell.client, shell.me);
  const session = { formId: "hsk2-mini-1", answers: { one: "B" } };
  const before = renderHook(() => useExamSession());
  await vi.waitFor(() => {
    expect(before.result.current[0]).toBeNull();
  });
  shell.server.state.offline = true;
  await act(() => setLevel(1));
  await act(() => before.result.current[1](session));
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
