// The mock under way: one for each learner, on the device (docs/test-me.md §10,
// docs/contracts/app.md).

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { signIn } from "./fake-supabase";
import { takeExam, useExamSession } from "./functions";
import { currentLearner, currentView, forgetLearner } from "./learner";
import { openOutbox } from "./outbox";
import { onboarded, setUpShell, stored } from "./test-shell";

const shell = setUpShell("exam");

async function open() {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  const { result } = renderHook(() => useExamSession());
  await waitFor(() => {
    expect(result.current[0]).not.toBeUndefined();
  });
  return result;
}
const session = { formId: "hsk1-full-1", answers: { a: "B", b: null } };

test("there is none, then the one stored, at once and until taken away", async () => {
  const result = await open();
  expect(result.current[0]).toBeNull();
  await act(() => result.current[1](session));
  expect(result.current[0]).toEqual(session);
  await act(() => result.current[1](null));
  expect(result.current[0]).toBeNull();
});

test("it is still there at the next start, offline too", async () => {
  const first = await open();
  await act(() => first.current[1](session));
  shell.server.state.offline = true;
  shell.restart();
  const next = renderHook(() => useExamSession()).result;
  await waitFor(() => {
    expect(next.current[0]).toEqual(session);
  });
});

test("it stays the same object while other things change", async () => {
  const result = await open();
  await act(() => result.current[1](session));
  const first = result.current[0];
  await act(() => result.current[1](session));
  expect(result.current[0]).toBe(first);
});

test("signing out takes it, and another learner never sees it", async () => {
  const result = await open();
  await act(() => result.current[1](session));
  await act(() => forgetLearner());
  expect(await stored()).not.toContain(`learner:${shell.me}`);
  shell.me = `${shell.me}-next`;
  const next = await open();
  expect(next.current[0]).toBeNull();
});

test("a mock saved in another tab is shown in this one", async () => {
  const result = await open();
  // As the other tab keeps it.
  const other = await openOutbox(shell.me, () =>
    Promise.resolve({ outcome: "retry" }),
  );
  await other.setExam(JSON.stringify(session));
  await waitFor(() => {
    expect(result.current[0]).toEqual(session);
  });
  other.close();
});

// As a screen takes it, with what follows drawn.
const take = (tab: string) => act(() => takeExam(tab));

// As another tab keeps it, without this one having heard.
async function unheard(session: object) {
  const other = await openOutbox(shell.me, () =>
    Promise.resolve({ outcome: "retry" }),
  );
  vi.spyOn(BroadcastChannel.prototype, "postMessage").mockImplementationOnce(
    () => {},
  );
  await other.setExam(JSON.stringify(session));
  other.close();
}

// Tab "one" has it, then "two" takes it and answers.
async function takenOver() {
  const result = await open();
  await act(() => result.current[1]({ ...session, tab: "one" }));
  await unheard({ ...session, tab: "two", answers: { a: "C" } });
  return result;
}

test("taking it gives what the device holds, not what was last heard", async () => {
  const result = await takenOver();
  expect(result.current[0]).toMatchObject({ answers: { a: "B" } });
  await expect(take("one")).resolves.toBe(true);
  expect(result.current[0]).toEqual({
    ...session,
    tab: "one",
    answers: { a: "C" },
  });
});

test("where there is none there is none to take", async () => {
  const result = await open();
  await expect(take("one")).resolves.toBe(false);
  expect(result.current[0]).toBeNull();
});

test("a tab that had it writes no more once another has it", async () => {
  const result = await takenOver();
  await act(() => result.current[1]({ ...session, tab: "one" }, "one"));
  await waitFor(() => {
    expect(result.current[0]).toMatchObject({ tab: "two" });
  });
  expect(result.current[0]).toMatchObject({ answers: { a: "C" } });
});

test("nor does it bring back one that another has dropped", async () => {
  const result = await open();
  await act(() => result.current[1]({ ...session, tab: "one" }, "one"));
  expect(result.current[0]).toBeNull();
});

test("nor drops the one another has", async () => {
  const result = await takenOver();
  await act(() => result.current[1](null, "one"));
  await waitFor(() => {
    expect(result.current[0]).toMatchObject({ tab: "two" });
  });
});

test("the tab that has it drops it", async () => {
  const result = await open();
  await act(() => result.current[1]({ ...session, tab: "one" }));
  await act(() => result.current[1](null, "one"));
  expect(result.current[0]).toBeNull();
});

test("a read of everything that ends late does not bring an older mock back", async () => {
  const result = await open();
  await act(() => result.current[1]({ ...session, tab: "one" }));
  // The next read of everything stops short of showing what it read.
  let release: () => void = () => {};
  const gate = new Promise<void>((done) => (release = done));
  let held = false;
  const real = Reflect.get<IDBObjectStore, "getAll">(
    IDBObjectStore.prototype,
    "getAll",
  );
  vi.spyOn(IDBObjectStore.prototype, "getAll").mockImplementation(function (
    this: IDBObjectStore,
    query,
    count,
  ) {
    const request: IDBRequest<unknown[]> = real.call(this, query, count);
    if (this.name !== "refused" || held) return request;
    held = true;
    return {
      set onsuccess(ended: () => void) {
        request.onsuccess = () => void gate.then(ended);
      },
      get result(): unknown {
        return request.result;
      },
    } as unknown as typeof request;
  });
  const other = await openOutbox(shell.me, () =>
    Promise.resolve({ outcome: "retry" }),
  );
  await act(() => other.setTalkHelp("any"));
  await waitFor(() => {
    expect(held).toBe(true);
  });
  await act(() => result.current[1]({ ...session, tab: "two" }));
  await act(async () => {
    release();
    await new Promise((done) => setTimeout(done, 20));
  });
  expect(result.current[0]).toMatchObject({ tab: "two" });
  other.close();
});

// A read of everything stands in the way of the next save, which a tab closed
// at that moment would lose.
test("no save, take or drop of the mock reads the whole account", async () => {
  const result = await open();
  // The read of the server's rows that opening starts is over.
  await waitFor(() => {
    expect(currentView().profile).toBeTruthy();
  });
  const other = await openOutbox(shell.me, () =>
    Promise.resolve({ outcome: "retry" }),
  );
  const whole = vi.spyOn(IDBDatabase.prototype, "transaction");
  await act(() => result.current[1]({ ...session, tab: "one" }));
  await act(() => result.current[1]({ ...session, tab: "one" }, "one"));
  await take("two");
  await act(() => result.current[1](null, "two"));
  await act(() => other.setExam(JSON.stringify(session)));
  await waitFor(() => {
    expect(result.current[0]).toEqual(session);
  });
  expect(whole).toHaveBeenCalled();
  expect(
    whole.mock.calls.map(([stores]) => JSON.stringify(stores)),
  ).not.toContainEqual(expect.stringContaining("rows"));
  other.close();
});

test("a save under way as the learner is closed does not fail", async () => {
  await open();
  const learner = await currentLearner();
  const saving = learner.setExam(JSON.stringify(session));
  // As a change of user does.
  learner.close();
  await expect(saving).resolves.toBeUndefined();
});
