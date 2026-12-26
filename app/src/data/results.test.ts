// The retest list and the quiz results (docs/contracts/app.md, data functions),
// against the stand-in server.

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { useRefused } from "./account";
import { signIn } from "./fake-supabase";
import {
  addToRetest,
  clearRetest,
  saveQuizResult,
  useLatestResult,
  useRetest,
  type QuizResult,
} from "./functions";
import { currentLearner } from "./learner";
import { onboarded, setUpShell } from "./test-shell";

const shell = setUpShell("results");

const quiz = (id: string, level = 2): QuizResult => ({
  id,
  level,
  totalItems: 10,
  correctItems: 7,
  missed: [{ itemId: "hsk2-qq-a", answer: null }],
  skills: ["reading"],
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

test("items are listed oldest first, once each, and cleared", async () => {
  const { result } = await app();
  await act(() => addToRetest(["hsk3-qq-b", "hsk1-qq-a", "hsk3-qq-b"]));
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
  await waitFor(() => {
    expect(listed()).toBeDefined();
  });
  const addedAt = listed();
  shell.server.state.down = true;
  // Added again while waiting: it keeps its place and its time.
  await act(() => addToRetest(["hsk1-qq-old"]));
  expect(listed()).toBe(addedAt);
  await act(async () => {
    await addToRetest(["hsk2-qq-new"]);
    await clearRetest("hsk1-qq-old");
    await saveQuizResult(quiz("r1"));
    await saveQuizResult(quiz("r1"));
  });
  await waitFor(() => {
    expect(result.current.retests?.map((r) => r.itemId)).toEqual([
      "hsk2-qq-new",
    ]);
  });
  expect(result.current.latest).toMatchObject({
    id: "r1",
    level: 2,
    correctItems: 7,
    status: "final",
    passed: null,
  });
  expect(result.current.first).toBeNull();
  expect(result.current.mock).toBeNull();
  shell.server.state.down = false;
  act(() => {
    dispatchEvent(new Event("online"));
  });
  await sent();
  expect(onList()).toEqual(["hsk2-qq-new"]);
  expect([...shell.server.results(shell.me).keys()]).toEqual(["r1"]);
  expect(result.current.refused).toEqual([]);
});

test("the newest result of the mode and level is the one given", async () => {
  const { result } = await app();
  for (const [id, level] of [
    ["a", 1],
    ["b", 2],
  ] as const) {
    await act(() => saveQuizResult(quiz(id, level)));
    await sent();
  }
  await waitFor(() => {
    expect(result.current.latest?.id).toBe("b");
  });
  expect(result.current.first?.id).toBe("a");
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
  await act(() => saveQuizResult({ ...quiz("bad"), correctItems: 11 }));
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
