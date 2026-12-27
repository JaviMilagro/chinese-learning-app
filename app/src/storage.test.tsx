// A device that will not keep what the learner does (docs/contracts/app.md,
// Offline): full, refused, or left behind by a deleted account.

import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { NotSaved } from "./features/account";
import { dismissUnsaved, saveName, useUnsaved } from "./data/account";
import { signIn } from "./data/fake-supabase";
import {
  putReviews,
  saveQuizResult,
  setLevel,
  submitMock,
  useExamSession,
  useMockResult,
  useProfile,
  useReviewItems,
} from "./data/functions";
import { currentLearner } from "./data/learner";
import { useRouting } from "./data/missed";
import {
  onboarded,
  setUpShell,
  signInOnboarded,
  stored,
} from "./data/test-shell";
import { standInForDialog } from "./ui/test-dialog";
import { NEW_STATE, schedule } from "./lib/srs";
import type { TestItem } from "./lib/content-types";

const shell = setUpShell("storage");
standInForDialog();

// As a full device does: everything can be read, and no write is kept.
function fill() {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the database
  const real = IDBDatabase.prototype.transaction;
  return vi
    .spyOn(IDBDatabase.prototype, "transaction")
    .mockImplementation(function (this: IDBDatabase, names, mode, options) {
      const transaction = real.call(this, names, mode, options);
      if (mode === "readwrite")
        queueMicrotask(() => {
          transaction.abort();
        });
      return transaction;
    });
}

async function open() {
  await signInOnboarded(shell);
  const shown = renderHook(() => ({
    unsaved: useUnsaved(),
    profile: useProfile(),
    words: useReviewItems("word"),
    exam: useExamSession(),
  })).result;
  await waitFor(() => {
    expect(shown.current.words).toBeDefined();
  });
  return shown;
}

const review = {
  ...schedule(NEW_STATE, "good", new Date()),
  kind: "word" as const,
  itemKey: "爱|ài",
  level: 1,
};
const quiz = {
  id: "11111111-1111-4111-8111-111111111111" as const,
  level: 2,
  totalItems: 1,
  correctItems: 1,
  missed: [],
  skills: ["listening" as const],
  asked: ["hsk2-qq-one"],
};
const sent = (fn: string) =>
  shell.server.calls.filter((c) => c.path.endsWith(fn) && c.method !== "GET");

test("with the device full, a change is sent at once, and once", async () => {
  const shown = await open();
  const full = fill();
  await act(() => putReviews([review]));
  await act(() => setLevel(3));
  await act(() => saveQuizResult(quiz));
  expect(shown.current.words).toMatchObject([{ itemKey: "爱|ài", reps: 1 }]);
  expect(shown.current.profile?.hskLevel).toBe(3);
  expect(shell.server.items(shell.me).size).toBe(1);
  expect(shell.server.results(shell.me).has(quiz.id)).toBe(true);
  expect(shown.current.unsaved).toBe(false);

  full.mockRestore();
  await act(async () => (await currentLearner()).outbox.flush());
  for (const fn of ["put_reviews", "set_level", "test_results"])
    expect(sent(fn)).toHaveLength(1);
});

test("with the device full, a mock that is handed in is sent", async () => {
  await open();
  const request = {
    id: crypto.randomUUID(),
    level: 2,
    length: "mini" as const,
    delivery: "computer" as const,
    formId: "hsk2-mini-1",
    answers: [{ itemId: "one", answer: "B" }],
  };
  const result = renderHook(() => useMockResult(request.id)).result;
  fill();
  await act(() => submitMock(request));
  expect(result.current).toMatchObject({ id: request.id });
  expect(sent("/mock/results")).toHaveLength(1);
});

test("with no connection too, the learner is told, and nothing is sent later", async () => {
  const shown = await open();
  const full = fill();
  shell.server.state.offline = true;
  await act(async () => {
    await expect(putReviews([review])).rejects.toThrow();
  });
  expect(shown.current.unsaved).toBe(true);
  expect(shown.current.words).toEqual([]);

  act(dismissUnsaved);
  expect(shown.current.unsaved).toBe(false);
  shell.server.state.offline = false;
  full.mockRestore();
  await act(async () => (await currentLearner()).outbox.flush());
  expect(shell.server.items(shell.me).size).toBe(0);
});

test("a change does not pass one it follows that is still waiting", async () => {
  const shown = await open();
  shell.server.state.down = true;
  await act(() => putReviews([review]));
  shell.server.state.down = false;
  fill();
  shell.server.calls.length = 0;
  await act(async () => {
    await expect(putReviews([review])).rejects.toThrow();
  });
  expect(shown.current.unsaved).toBe(true);
});

test("a mock under way that cannot be kept is said once", async () => {
  const shown = await open();
  const save = (session: unknown) =>
    act(async () => {
      await shown.current.exam[1](session).catch(() => undefined);
    });
  fill();
  // Taking one away loses nothing.
  await save(null);
  expect(shown.current.unsaved).toBe(false);
  await save({ answer: "A" });
  expect(shown.current.unsaved).toBe(true);
  act(dismissUnsaved);
  await save({ answer: "B" });
  expect(shown.current.unsaved).toBe(false);
});

test("the app says it over the screen, until it has been read", async () => {
  await open();
  render(<NotSaved />);
  fill();
  shell.server.state.offline = true;
  await act(async () => {
    await expect(putReviews([review])).rejects.toThrow();
  });
  screen.getByRole("heading", { name: "Your last change could not be saved." });
  fireEvent.click(screen.getByRole("button", { name: "OK" }), { detail: 1 });
  expect(screen.queryByRole("button", { name: "OK" })).toBeNull();
});

test("a name the server has is no failure on a full device", async () => {
  const shown = await open();
  fill();
  await act(() => saveName("Bo"));
  expect(shown.current.profile?.name).toBe("Bo");
});

test("a fresh read is shown though the device cannot keep it", async () => {
  const shown = await open();
  fill();
  shell.server.profiles.set(shell.me, { ...onboarded(), display_name: "Cy" });
  await act(async () => (await currentLearner()).reread());
  await waitFor(() => {
    expect(shown.current.profile?.name).toBe("Cy");
  });
});

// docs/test-me.md §5.4: a word is shown as saved only where it is.
test("a missed item that cannot be saved is not shown as saved", async () => {
  await open();
  const item = (destination: string, review: object) =>
    ({
      itemId: `hsk1-${destination}`,
      level: 1,
      review: { destination, vocabWordId: null, targetChar: null, ...review },
    }) as unknown as TestItem;
  const word = item("vocabulary", { vocabWordId: "爱|ài" });
  const routing = renderHook(() => useRouting()).result;
  fill();
  shell.server.state.offline = true;
  // The retest list is written first, and fails first.
  await act(() => routing.current.send([item("retest", {}), word]));
  expect(routing.current.sent(word)).toBe(false);
});

test("with storage refused the app says so, and signing out works", async () => {
  vi.spyOn(indexedDB, "open").mockImplementation(() => {
    throw new DOMException("refused", "SecurityError");
  });
  await signIn(shell.client, shell.me);
  render(<App />);
  await screen.findByRole("heading", { name: "Storage is blocked." });
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await screen.findByRole("heading", { name: "Learn Chinese" });
});

const deleted = (code: string, status = 403) => {
  shell.server.profiles.delete(shell.me);
  shell.server.state.noUser = { status, code };
};

test("a device whose account is gone removes its copy", async () => {
  await open();
  const database = `learner:${shell.me}`;
  expect(await stored()).toContain(database);
  deleted("user_not_found");
  await act(async () => {
    (await currentLearner()).refresh();
  });
  await vi.waitFor(async () => {
    expect(await stored()).not.toContain(database);
  });
  expect(sessionStorage.getItem("chinese-learning-app.farewell")).toBe(
    "deleted",
  );
});

test.each([
  ["session_not_found", 403],
  ["bad_jwt", 403],
  ["unexpected_failure", 500],
])("a copy is kept where the server says %s", async (code, status) => {
  await open();
  sessionStorage.clear();
  deleted(code, status);
  // For a session it says is gone, the library signs out and the read ends.
  await act(async () =>
    (await currentLearner()).reread().catch(() => undefined),
  );
  // What sign-in would say is noted before the copy goes.
  expect(sessionStorage.getItem("chinese-learning-app.farewell")).toBeNull();
  expect(await stored()).toContain(`learner:${shell.me}`);
});
