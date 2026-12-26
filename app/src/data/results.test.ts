// The retest list and the quiz results (docs/contracts/app.md, data functions),
// against the stand-in server.

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useRefused } from "./account";
import { signIn } from "./fake-supabase";
import {
  addToRetest,
  clearRetest,
  saveQuizResult,
  useAskedItems,
  useLatestResult,
  useRetest,
  type QuizResult,
} from "./functions";
import { currentLearner } from "./learner";
import { toResultRow, type ResultRow } from "./results";
import { onboarded, setUpShell } from "./test-shell";

const shell = setUpShell("results");

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}` as const;
const quiz = (n: number, level = 2): QuizResult => ({
  id: id(n),
  level,
  totalItems: 10,
  correctItems: 7,
  missed: [{ itemId: "hsk2-qq-a", answer: null }],
  skills: ["reading"],
  asked: [`hsk${String(level)}-qq-${String(n)}`, "hsk2-qq-a"],
});

async function app() {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  const hooks = renderHook(() => ({
    retests: useRetest(),
    latest: useLatestResult("quiz"),
    first: useLatestResult("quiz", 1),
    mock: useLatestResult("mock"),
    refused: useRefused(),
  }));
  await waitFor(() => {
    expect(hooks.result.current.retests).toBeDefined();
  });
  return hooks;
}

const onList = () => [...shell.server.retests(shell.me).keys()];
const writes = () => shell.server.calls.filter((c) => c.method !== "GET");
const sent = () =>
  waitFor(async () => {
    const { outbox } = await currentLearner();
    expect(await outbox.unsent()).toEqual([]);
  });

// The server answers again, and what waited is sent.
const reconnect = async () => {
  shell.server.state.down = false;
  act(() => {
    dispatchEvent(new Event("online"));
  });
  await sent();
};

test("items are listed oldest first, once each, and cleared", async () => {
  // Those of one call have one time, and no order of their own.
  const { result } = await app();
  await act(() => addToRetest(["hsk3-qq-b"]));
  await sent();
  await act(() => addToRetest(["hsk1-qq-a"]));
  await sent();
  await act(() => addToRetest(["hsk1-qq-a", "hsk2-full-1/W1/3"]));
  await sent();
  await waitFor(() => {
    expect(result.current.retests?.map((r) => [r.itemId, r.level])).toEqual([
      ["hsk3-qq-b", 3],
      ["hsk1-qq-a", 1],
      ["hsk2-full-1/W1/3", 2],
    ]);
  });
  expect(onList()).toHaveLength(3);
  await act(() => clearRetest("hsk1-qq-a"));
  await sent();
  expect(onList()).toEqual(["hsk3-qq-b", "hsk2-full-1/W1/3"]);
  await waitFor(() => {
    expect(result.current.retests).toHaveLength(2);
  });
  expect(result.current.refused).toEqual([]);
});

test("the list and a result show offline, and are sent once later", async () => {
  const { result } = await app();
  await act(() => addToRetest(["hsk1-qq-old"]));
  await sent();
  const listed = () => result.current.retests?.[0]?.addedAt;
  // Until the view is read again after the send, it shows this device's time.
  const addedAt = shell.server.retests(shell.me).get("hsk1-qq-old")?.added_at;
  await waitFor(() => {
    expect(listed()).toBe(addedAt);
  });
  shell.server.state.down = true;
  // Added again while waiting: it keeps its place and its time. The other one
  // shows that the list has been made again.
  await act(() => addToRetest(["hsk1-qq-old", "hsk1-qq-more"]));
  await waitFor(() => {
    expect(result.current.retests).toHaveLength(2);
  });
  expect(listed()).toBe(addedAt);
  await act(() => clearRetest("hsk1-qq-more"));
  await act(async () => {
    await addToRetest(["hsk2-qq-new"]);
    await clearRetest("hsk1-qq-old");
    await saveQuizResult(quiz(1));
    await saveQuizResult(quiz(1));
  });
  await waitFor(() => {
    expect(result.current.retests?.map((r) => r.itemId)).toEqual([
      "hsk2-qq-new",
    ]);
  });
  expect(result.current.latest).toMatchObject({
    id: id(1),
    level: 2,
    correctItems: 7,
    status: "final",
    passed: null,
  });
  expect(result.current.first).toBeNull();
  expect(result.current.mock).toBeNull();
  await reconnect();
  expect(onList()).toEqual(["hsk2-qq-new"]);
  expect([...shell.server.results(shell.me).keys()]).toEqual([id(1)]);
  expect(result.current.refused).toEqual([]);
});

test("the newest result of the mode and level is the one given", async () => {
  const { result } = await app();
  for (const n of [1, 2]) {
    await act(() => saveQuizResult(quiz(n, n)));
    await sent();
  }
  await waitFor(() => {
    expect(result.current.latest?.id).toBe(id(2));
  });
  expect(result.current.first?.id).toBe(id(1));
  expect(result.current.mock).toBeNull();
});

test("an item whose id says no level is refused before anything", async () => {
  await app();
  await expect(addToRetest(["hsk1-qq-a", "qq-b"])).rejects.toThrow("qq-b");
  await addToRetest([]);
  const { outbox } = await currentLearner();
  expect(await outbox.unsent()).toEqual([]);
  expect(writes()).toEqual([]);
});

test("a result the server refuses is reported", async () => {
  const { result } = await app();
  await act(() => saveQuizResult({ ...quiz(1), correctItems: 11 }));
  await waitFor(() => {
    expect(result.current.refused.map((r) => r.change)).toEqual(["practice"]);
  });
});

test.each([
  ["empty", () => new Response(null, { status: 200 })],
  ["a portal's page", () => new Response("<html>", { status: 201 })],
])("a write answered with %s is kept and sent again", async (_, answer) => {
  await app();
  const real = fetch;
  let proxy = true;
  globalThis.fetch = (input, init) => {
    const request = new Request(input, init);
    return proxy && request.method !== "GET"
      ? Promise.resolve(answer())
      : real(input, init);
  };
  await act(() => addToRetest(["hsk1-qq-a"]));
  const { outbox } = await currentLearner();
  await act(() => outbox.flush());
  expect(await outbox.unsent()).toHaveLength(1);
  proxy = false;
  await act(() => outbox.flush());
  await sent();
  expect(onList()).toEqual(["hsk1-qq-a"]);
});

// The clock of this device may be behind the server's.
test("what waits to be sent is the latest, the last saved first", async () => {
  const { result } = await app();
  await act(() => saveQuizResult(quiz(1)));
  await sent();
  await waitFor(() => {
    expect(result.current.latest?.id).toBe(id(1));
  });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime("2026-02-28T23:56:00Z");
  shell.server.state.down = true;
  await act(() => saveQuizResult(quiz(2)));
  await waitFor(() => {
    expect(result.current.latest?.id).toBe(id(2));
  });
  vi.setSystemTime("2026-02-28T23:00:00Z");
  await act(() => saveQuizResult(quiz(3)));
  await waitFor(() => {
    expect(result.current.latest?.id).toBe(id(3));
  });
});

const row = (n: number, minute: number, more: Partial<ResultRow> = {}) => ({
  ...toResultRow(quiz(n)),
  created_at: new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString(),
  length: null,
  delivery: null,
  form_id: null,
  sections: null,
  parts: null,
  total: null,
  passed: null,
  band: null,
  ...more,
});
const seed = (rows: ResultRow[]) => {
  for (const r of rows) shell.server.results(shell.me).set(r.id, r);
};

test("the newest hundred of each mode are kept, mocks too", async () => {
  // The oldest quiz is the only one of level 1.
  seed([row(0, 0, { level: 1 })]);
  seed(Array.from({ length: 100 }, (_, i) => row(i + 1, i + 1)));
  seed([row(500, 0, { mode: "mock", total: 168, passed: false })]);
  const { result } = await app();
  expect(result.current.latest?.id).toBe(id(100));
  expect(result.current.first).toBeNull();
  expect(result.current.mock).toMatchObject({ id: id(500), total: 168 });
});

test("a list longer than a page is read whole, in one fixed order", async () => {
  const added_at = "2026-01-01T00:00:00+00:00";
  for (let n = 1001; n > 0; n--) {
    const item_id = `hsk1-qq-${String(n).padStart(4, "0")}`;
    shell.server
      .retests(shell.me)
      .set(item_id, { item_id, level: 1, added_at });
  }
  const { result } = await app();
  const ids = result.current.retests?.map((r) => r.itemId);
  expect(ids).toHaveLength(1001);
  // Of one time, so told apart by id, or two pages could give one twice.
  expect([ids?.[0], ids?.[1000]]).toEqual(["hsk1-qq-0001", "hsk1-qq-1001"]);
});

test("one write names an item once", async () => {
  await app();
  shell.server.state.down = true;
  await act(() => addToRetest(["hsk1-qq-a", "hsk1-qq-a"]));
  const { outbox } = await currentLearner();
  const [write] = await outbox.unsent();
  expect(write?.args.p_items).toEqual([{ item_id: "hsk1-qq-a", level: 1 }]);
});

test("a retest item the server refuses is reported", async () => {
  const { result } = await app();
  await act(() => addToRetest([`hsk1-${"x".repeat(100)}`]));
  await waitFor(() => {
    expect(result.current.refused.map((r) => r.change)).toEqual(["saved"]);
  });
});

// docs/contracts/app.md, Retest list and results: what was asked before.
test("the questions asked at a level, over all its quizzes, each once", async () => {
  await app();
  const asked = renderHook(() => useAskedItems(2));
  await waitFor(() => {
    expect(asked.result.current).toEqual([]);
  });
  await act(() => saveQuizResult(quiz(1)));
  await sent();
  await act(() => saveQuizResult(quiz(3, 3)));
  await sent();
  shell.server.state.down = true;
  await act(() => saveQuizResult(quiz(2)));
  await waitFor(() => {
    expect(asked.result.current).toEqual([
      "hsk2-qq-2",
      "hsk2-qq-a",
      "hsk2-qq-1",
    ]);
  });
});

test("a result stored without the questions asked has none", async () => {
  shell.server
    .results(shell.me)
    .set(id(1), { ...toResultRow(quiz(1)), asked: null } as ResultRow);
  const { result } = await app();
  const hook = renderHook(() => useAskedItems(2));
  await waitFor(() => {
    expect(result.current.latest?.asked).toBeNull();
  });
  expect(hook.result.current).toEqual([]);
});

// A write queued by the version before this one has no `asked`.
test("a result queued without the questions asked is still sent", async () => {
  const { result } = await app();
  // As that version queued it: saveQuizResult would name the field.
  const row: Partial<ResultRow> = toResultRow(quiz(1));
  delete row.asked;
  // While it waits, too, it has none.
  shell.server.state.down = true;
  const { outbox } = await currentLearner();
  await act(() =>
    outbox.add({ fn: "save_quiz_result", args: { p_result: row }, at: "" }),
  );
  await waitFor(() => {
    expect(result.current.latest).toMatchObject({ id: id(1), asked: null });
  });
  await reconnect();
  expect(result.current.refused).toEqual([]);
  expect(shell.server.results(shell.me).get(id(1))?.correct_items).toBe(7);
});

test("a database without the column keeps a result waiting until it has it", async () => {
  const { result } = await app();
  const database = fetch;
  let without = true;
  let refused = 0;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) => {
    if (!without || init?.method !== "POST") return database(input, init);
    refused++;
    // PostgREST's answer for a column the table does not have.
    return Promise.resolve(
      Response.json({ code: "PGRST204" }, { status: 400 }),
    );
  });
  await act(() => saveQuizResult(quiz(1)));
  await waitFor(() => {
    expect(refused).toBe(1);
  });
  const { outbox } = await currentLearner();
  expect(await outbox.unsent()).toHaveLength(1);
  expect(result.current.refused).toEqual([]);
  without = false;
  await reconnect();
  expect(shell.server.results(shell.me).get(id(1))?.asked).toEqual(
    quiz(1).asked,
  );
});

// A stored quiz saved again, offline, is not newer than those stored after it,
// and one queued twice is the first as the database keeps it.
test("saving a quiz again does not make it the latest", async () => {
  const { result } = await app();
  for (const n of [1, 2]) {
    await act(() => saveQuizResult(quiz(n)));
    await sent();
  }
  await waitFor(() => {
    expect(result.current.latest?.id).toBe(id(2));
  });
  shell.server.state.down = true;
  // A change queued after the others shows once theirs do.
  const shown = async (itemId: string) => {
    await act(() => addToRetest([itemId]));
    await waitFor(() => {
      expect(result.current.retests?.map((r) => r.itemId)).toContain(itemId);
    });
  };
  await act(() => saveQuizResult(quiz(1)));
  await shown("hsk1-qq-a");
  expect(result.current.latest?.id).toBe(id(2));
  await act(() => saveQuizResult(quiz(3)));
  await act(() => saveQuizResult({ ...quiz(3), correctItems: 1 }));
  await shown("hsk1-qq-b");
  expect(result.current.latest).toMatchObject({ id: id(3), correctItems: 7 });
});

test("a clear the server refuses is reported as the saved list", async () => {
  const { result } = await app();
  const database = fetch;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) =>
    init?.method === "DELETE"
      ? Promise.resolve(Response.json({ code: "23514" }, { status: 400 }))
      : database(input, init),
  );
  await act(() => clearRetest("hsk1-qq-a"));
  await waitFor(() => {
    expect(result.current.refused.map((r) => r.change)).toEqual(["saved"]);
  });
});

test("what was asked is not known before the results are read", async () => {
  shell.server.state.down = true;
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  const asked = renderHook(() => useAskedItems(2));
  await currentLearner();
  expect(asked.result.current).toBeUndefined();
});

// A column named that an older database lacks would fail the whole read.
test("results are read without naming their columns", async () => {
  const database = fetch;
  const named: (string | null)[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname.endsWith("/test_results"))
      named.push(url.searchParams.get("select"));
    return database(input, init);
  });
  await app();
  expect(new Set(named)).toEqual(new Set(["*"]));
});
