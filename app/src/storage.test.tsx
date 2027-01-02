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
  markMock,
  submitMock,
  useExamSession,
  useMockResult,
  useProfile,
  useReviewItems,
  useWritingSubmissions,
} from "./data/functions";
import { currentLearner } from "./data/learner";
import { useRouting } from "./data/missed";
import { openOutbox } from "./data/outbox";
import {
  onboarded,
  setUpShell,
  shownStored,
  signInOnboarded,
  stored,
} from "./data/test-shell";
import { SETTLE_MS } from "./ui/press";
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
      if (mode === "readwrite") {
        // It fails as it commits, so an early commit must not get past that.
        transaction.commit = () => undefined;
        queueMicrotask(() => {
          transaction.abort();
        });
      }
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
const aMock = (answer: string) => ({
  id: crypto.randomUUID(),
  level: 2,
  length: "mini" as const,
  delivery: "computer" as const,
  formId: "hsk2-mini-1",
  answers: [{ itemId: "one", answer }],
});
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
  expect(shown.current.unsaved).toBeNull();

  full.mockRestore();
  await act(async () => (await currentLearner()).outbox.flush());
  for (const fn of ["put_reviews", "set_level", "test_results"])
    expect(sent(fn)).toHaveLength(1);
});

test("with the device full, a mock that is handed in is sent", async () => {
  await open();
  const request = aMock("B");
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
  expect(shown.current.unsaved).toBe("change");
  expect(shown.current.words).toEqual([]);

  act(dismissUnsaved);
  expect(shown.current.unsaved).toBeNull();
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
  expect(shown.current.unsaved).toBe("change");
});

test("a mock under way that cannot be kept is said once", async () => {
  const shown = await open();
  const save = (session: unknown) =>
    act(async () => {
      await shown.current.exam[1](session).catch(() => undefined);
    });
  let full = fill();
  // Taking one away loses nothing.
  await save(null);
  expect(shown.current.unsaved).toBeNull();
  await save({ answer: "A" });
  expect(shown.current.unsaved).toBe("mock");
  act(dismissUnsaved);
  await save({ answer: "B" });
  expect(shown.current.unsaved).toBeNull();

  // Once it has been kept again, the next failure is news.
  full.mockRestore();
  await save({ answer: "C" });
  full = fill();
  await save({ answer: "D" });
  expect(shown.current.unsaved).toBe("mock");
  full.mockRestore();
  await save({ answer: "E" });
  expect(shown.current.unsaved).toBeNull();
});

test("a setting of a talk that cannot be kept is said", async () => {
  const shown = await open();
  fill();
  const learner = await currentLearner();
  for (const set of [
    () => learner.setTalkPinyin("on"),
    () => learner.setTalkHelp("english"),
  ]) {
    await act(async () => {
      await expect(set()).rejects.toThrow();
    });
    expect(shown.current.unsaved).toBe("setting");
    act(dismissUnsaved);
  }
});

test("a change that was lost is not covered by a lesser loss", async () => {
  const shown = await open();
  fill();
  shell.server.state.offline = true;
  await act(async () => {
    await expect(putReviews([review])).rejects.toThrow();
  });
  await act(async () => {
    await expect(shown.current.exam[1]({ answer: "A" })).rejects.toThrow();
  });
  expect(shown.current.unsaved).toBe("change");
});

test("what only this device keeps is said without covering the screen", async () => {
  const shown = await open();
  render(<NotSaved />);
  fill();
  await act(async () => {
    await shown.current.exam[1]({ answer: "A" }).catch(() => undefined);
  });
  expect(screen.getByRole("alert")).toHaveTextContent("your mock");
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "OK" }));
  expect(screen.queryByRole("alert")).toBeNull();
});

// Its own screen says it, and offers to try again (HandIn.tsx).
test("a mock that cannot be handed in is not said a second time", async () => {
  const shown = await open();
  fill();
  shell.server.state.offline = true;
  await act(async () => {
    await expect(
      submitMock({
        id: crypto.randomUUID(),
        level: 2,
        length: "mini",
        delivery: "computer",
        formId: "hsk2-mini-1",
        answers: [],
      }),
    ).rejects.toThrow();
  });
  expect(shown.current.unsaved).toBeNull();
});

test("a mock marked on a full device shows its marks", async () => {
  await open();
  // A sentence, so that there is something to mark.
  const request = aMock("我很好。");
  const marks = renderHook(() => ({
    row: useMockResult(request.id),
    sentences: useWritingSubmissions(request.id),
  })).result;
  await act(() => submitMock(request));
  await shownStored(request.id);
  fill();
  await act(() => markMock(request.id));
  expect(marks.current.row).toMatchObject({ status: "final" });
  expect(marks.current.sentences?.[0]?.feedback).toEqual({});
});

// The server's answers are laid over a full device only until it takes them.
test("with room again, a newer name shows over what was not kept", async () => {
  const shown = await open();
  const full = fill();
  await act(() => setLevel(3));
  full.mockRestore();
  await act(() => saveName("Bo"));
  expect(shown.current.profile?.name).toBe("Bo");
  expect(shown.current.profile?.hskLevel).toBe(3);
});

test("with room again, what another tab stores shows over what was not kept", async () => {
  const shown = await open();
  const full = fill();
  await act(() => putReviews([review]));
  full.mockRestore();
  const [row] = shell.server.items(shell.me).values();
  const other = await openOutbox(shell.me, () =>
    Promise.resolve({ outcome: "sent", rows: [{ ...row, reps: 7 }] }),
  );
  await act(() => other.add({ fn: "put_reviews", args: { p_items: [row] } }));
  await waitFor(() => {
    expect(shown.current.words).toMatchObject([{ reps: 7 }]);
  });
  other.close();
});

test("a later read that is kept replaces what was not", async () => {
  const shown = await open();
  const reread = () =>
    act(async () => (await currentLearner()).reread().then(() => undefined));
  const full = fill();
  shell.server.profiles.set(shell.me, { ...onboarded(), display_name: "Cy" });
  await reread();
  full.mockRestore();
  shell.server.profiles.set(shell.me, { ...onboarded(), display_name: "Di" });
  await reread();
  await waitFor(() => {
    expect(shown.current.profile?.name).toBe("Di");
  });
});

test("a learner who has left sends nothing the device cannot keep", async () => {
  await open();
  const learner = await currentLearner();
  fill();
  const added = learner.add({ fn: "set_level", args: { p_level: 1 } });
  learner.close();
  await expect(added).rejects.toThrow();
  expect(sent("set_level")).toEqual([]);
});

// A stray tap must not put it away unread.
test("the app says it over the screen, until its button is pressed", async () => {
  await open();
  render(<NotSaved />);
  fill();
  shell.server.state.offline = true;
  await act(async () => {
    await expect(putReviews([review])).rejects.toThrow();
  });
  screen.getByRole("heading", { name: "Your last change could not be saved." });
  await new Promise((later) => setTimeout(later, SETTLE_MS));
  const box = screen.getByRole("dialog");
  fireEvent.pointerDown(box);
  fireEvent.pointerUp(box);
  fireEvent.click(box, { detail: 1 });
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
  const press = (name: string) => {
    fireEvent.click(screen.getByRole("button", { name }));
  };
  // It says what signing out takes with it, and can be taken back.
  press("Sign out");
  // The heading asks, and no longer says what brought the learner here.
  screen.getByRole("heading", { name: "Sign out?" });
  expect(document.title).toBe("Sign out? · Learn Chinese");
  expect(
    screen.queryByRole("heading", { name: "Storage is blocked." }),
  ).toBeNull();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Changes not sent yet will be deleted from this device.",
  );
  press("Cancel");
  screen.getByRole("heading", { name: "Storage is blocked." });
  screen.getByRole("button", { name: "Reload" });
  press("Sign out");
  press("Sign out and delete");
  await screen.findByRole("heading", { name: "Learn Chinese" });
});

test("a device with no room to open says that it is full", async () => {
  vi.spyOn(indexedDB, "open").mockImplementation(() => {
    throw new DOMException("no room", "QuotaExceededError");
  });
  await signIn(shell.client, shell.me);
  render(<App />);
  await screen.findByRole("heading", { name: "This device is full." });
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
