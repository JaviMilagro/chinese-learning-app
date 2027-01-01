// A finished mock: docs/contracts/app.md, A finished mock.

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { countUnsaved, learnerToken, signOut } from "./account";
import { ApiError } from "./api";
import { signIn } from "./fake-supabase";
import {
  lookAtMarking,
  markMock,
  saveQuizResult,
  setLevel,
  submitMock,
  useMockResult,
  useProfile,
  useRefusedMock,
  useSatForms,
  useWaitingMock,
  useWaitingMockById,
  useWritingSubmissions,
  type MockRequest,
} from "./functions";
import { currentLearner } from "./learner";
import { FIRST_RETRY_MS } from "./outbox";
import {
  onboarded,
  setUpShell,
  shownStored,
  signInOnboarded,
} from "./test-shell";

const shell = setUpShell("mock");

const SENTENCE = "我很好。";
const mock = (formId: string, level = 2): MockRequest => ({
  id: crypto.randomUUID(),
  level,
  length: "mini",
  delivery: "computer",
  formId,
  answers: [
    { itemId: "one", answer: SENTENCE },
    { itemId: "two", answer: "B" },
  ],
});

async function open(id: string) {
  await signInOnboarded(shell);
  const shown = renderHook(() => ({
    row: useMockResult(id),
    sat: useSatForms(2),
    sentences: useWritingSubmissions(id),
    profile: useProfile(),
  })).result;
  await waitFor(() => {
    expect(shown.current.sat).toBeDefined();
    expect(shown.current.profile).toBeDefined();
  });
  return shown;
}
const posts = () =>
  shell.server.calls.filter((c) => c.path === "/mock/results");
const sendAgain = async () => {
  await act(async () => (await currentLearner()).outbox.flush());
};
const unsent = async () => (await currentLearner()).outbox.unsent();
const refused = async () => (await currentLearner()).outbox.refused();
const fail = (status: number, code: string) => {
  shell.server.state.apiError = { status, code };
};
const offline = () => {
  fail(503, "provider_unavailable");
};
// Stored by the server, and shown so.
const stored = async (request: MockRequest) => {
  await act(() => submitMock(request));
  await shownStored(request.id);
};

// docs/contracts/app.md, A finished mock.
test("the hooks show the mock as soon as it is submitted", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  offline();
  await act(() => submitMock(request));
  expect(shown.current.row).toBe("waiting");
  expect(shown.current.sat).toEqual(["hsk2-mini-1"]);
});

test("the newest mock of a level that waits to be sent is known", async () => {
  const first = mock("hsk2-mini-1");
  const second = mock("hsk2-full-1");
  await open(first.id);
  const waiting = renderHook(() => ({
    two: useWaitingMock(2),
    one: useWaitingMock(1),
    any: useWaitingMock(),
    older: useWaitingMockById(first.id),
  })).result;
  expect(waiting.current.two).toBeUndefined();
  offline();
  await act(() => submitMock(first));
  await act(() => submitMock(second));
  expect(waiting.current.two).toMatchObject({
    id: second.id,
    formId: "hsk2-full-1",
  });
  expect(waiting.current.one).toBeUndefined();
  // With no level, the newest of any.
  expect(waiting.current.any).toMatchObject({ id: second.id });
  // Any of them by its id, not only the newest.
  expect(waiting.current.older).toEqual({
    id: first.id,
    level: 2,
    formId: "hsk2-mini-1",
  });
});

test("a mock waits in the outbox and is sent with the same id", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  expect(shown.current.row).toBeNull();
  offline();
  await act(() => submitMock(request));
  await sendAgain();
  expect(shown.current.row).toBe("waiting");
  expect(await unsent()).toHaveLength(1);

  shell.server.state.apiError = null;
  await sendAgain();
  await waitFor(() => {
    expect(shown.current.row).toMatchObject({ status: "marking" });
  });
  expect(posts().length).toBeGreaterThan(1);
  for (const { body } of posts()) expect(body).toEqual(request);
  expect(shown.current.sat).toEqual(["hsk2-mini-1"]);
  expect(shown.current.sentences).toEqual([
    { itemId: "one", answerText: SENTENCE, feedback: null },
  ]);
});

// A mock that the server answers with this error, once sent again.
async function sendRefused(status: number, code: string) {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  fail(status, code);
  await act(() => submitMock(request));
  await sendAgain();
  return shown;
}

// An unknown paper is what a server behind the app answers.
test.each([
  [404, "not_found"],
  [401, "not_signed_in"],
  [429, "cap_reached"],
  [500, "internal"],
  [503, "provider_unavailable"],
])("a %i keeps the mock to be sent again", async (status, code) => {
  const shown = await sendRefused(status, code);
  expect(posts().length).toBeGreaterThan(0);
  expect(await unsent()).toHaveLength(1);
  expect(await refused()).toEqual([]);
  expect(shown.current.row).toBe("waiting");
});

test.each([
  [422, "invalid"],
  [409, "conflict"],
  [403, "level_locked"],
])("a %i drops the mock and reports it", async (status, code) => {
  const shown = await sendRefused(status, code);
  await waitFor(async () => {
    expect(await refused()).toHaveLength(1);
  });
  expect(await unsent()).toEqual([]);
  await waitFor(() => {
    expect(shown.current.row).toBeNull();
  });
});

test("a mock that cannot be sent holds nothing back", async () => {
  const first = mock("hsk2-mini-1");
  const second = mock("hsk2-mini-2");
  await open(first.id);
  offline();
  await act(() => submitMock(first));
  await act(() => submitMock(second));
  await act(() => setLevel(3));
  await sendAgain();
  await waitFor(() => {
    expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(3);
  });
  // Both mocks were tried, and both are still to be sent, so signing out warns.
  expect(new Set(posts().map((c) => (c.body as MockRequest).id))).toEqual(
    new Set([first.id, second.id]),
  );
  expect(await countUnsaved()).toBe(2);
});

test("a mock that failed is tried again by itself", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  offline();
  await act(() => submitMock(request));
  await waitFor(() => {
    expect(posts().length).toBeGreaterThan(0);
  });
  shell.server.state.apiError = null;
  await waitFor(
    () => {
      expect(shown.current.row).toMatchObject({ status: "marking" });
    },
    { timeout: FIRST_RETRY_MS * 3 },
  );
});

test("the papers sat at a level are oldest first, each once", async () => {
  const older = mock("hsk2-mini-3");
  const newer = mock("hsk2-mini-2");
  const other = mock("hsk1-mini-1", 1);
  const waiting = mock("hsk2-mini-1");
  const shown = await open(waiting.id);
  for (const request of [older, other, newer]) await stored(request);
  offline();
  await act(() => submitMock(mock("hsk1-mini-2", 1)));
  await act(() => submitMock(waiting));
  await act(() => submitMock(waiting));
  expect(shown.current.sat).toEqual([
    "hsk2-mini-3",
    "hsk2-mini-2",
    "hsk2-mini-1",
  ]);
  // Stored, and still queued: the answer to it was lost.
  await act(() => submitMock(older));
  expect(shown.current.sat).toEqual([
    "hsk2-mini-3",
    "hsk2-mini-2",
    "hsk2-mini-1",
  ]);
});

test("a quiz is no mock's result, and each result has its own sentences", async () => {
  const id = crypto.randomUUID();
  const request = mock("hsk2-mini-1");
  const shown = await open(id);
  await act(() =>
    saveQuizResult({
      id,
      level: 2,
      totalItems: 1,
      correctItems: 1,
      missed: [],
      skills: ["listening"],
      asked: [],
    }),
  );
  await stored(request);
  expect(shown.current.row).toBeNull();
  expect(shown.current.sentences).toEqual([]);
});

// A passed full mock unlocks the next level in the database.
test("what a sent mock unlocked is read with it", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  Object.assign(shell.server.profiles.get(shell.me) ?? {}, {
    highest_unlocked_level: 4,
  });
  await stored(request);
  await waitFor(() => {
    expect(shown.current.profile?.highestUnlockedLevel).toBe(4);
  });
});

test("marking reads what it unlocked", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  await stored(request);
  Object.assign(shell.server.profiles.get(shell.me) ?? {}, {
    highest_unlocked_level: 4,
  });
  await act(() => markMock(request.id));
  await waitFor(() => {
    expect(shown.current.profile?.highestUnlockedLevel).toBe(4);
  });
});

test("every page of sentences is read, and is there offline", async () => {
  const id = crypto.randomUUID();
  for (let n = 0; n < 1001; n++)
    shell.server.submissions(shell.me).set(`${id} ${String(n)}`, {
      test_result_id: id,
      item_id: String(n),
      answer_text: SENTENCE,
      feedback: null,
    });
  const shown = await open(id);
  await waitFor(() => {
    expect(shown.current.sentences).toHaveLength(1001);
  });
  shell.server.state.offline = true;
  shell.restart();
  const again = renderHook(() => useWritingSubmissions(id)).result;
  await waitFor(() => {
    expect(again.current).toHaveLength(1001);
  });
});

test("while a result is being marked, asking and looking read nothing again", async () => {
  const request = mock("hsk2-mini-1");
  await open(request.id);
  await stored(request);
  shell.server.state.marking = true;
  const sent = vi.spyOn(globalThis, "fetch");
  await act(async () => {
    await expect(markMock(request.id)).resolves.toBe("marking");
    await expect(lookAtMarking(request.id)).resolves.toBe("marking");
  });
  // The two calls, and none to the project.
  // Beside what asks whether the server is awake.
  const urls = sent.mock.calls.map(([url]) => url as string);
  expect(urls.filter((url) => !url.endsWith("/health"))).toEqual([
    `https://api.test/mock/results/${request.id}/mark`,
    `https://api.test/mock/results/${request.id}/mark`,
  ]);
});

test("marking stores the row and its marks before it resolves", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  await stored(request);
  const limits = vi.spyOn(AbortSignal, "timeout");
  await act(() => markMock(request.id));
  expect(limits).toHaveBeenCalledWith(100_000);
  expect(shown.current.row).toMatchObject({ status: "final", total: 200 });
  expect(shown.current.sentences?.[0]?.feedback).toEqual({});

  // A read that began before the marking ended.
  Object.assign(shell.server.results(shell.me).get(request.id) ?? {}, {
    status: "marking",
  });
  for (const row of shell.server.submissions(shell.me).values())
    row.feedback = null;
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    display_name: "Read",
  });
  await act(async () => (await currentLearner()).reread());
  // The new read is on the screen.
  await waitFor(() => {
    expect(shown.current.profile?.name).toBe("Read");
  });
  expect(shown.current.row).toMatchObject({ status: "final" });
  expect(shown.current.sentences?.[0]?.feedback).toEqual({});
});

// The database cannot be reached, the backend can.
test("marks that cannot be read do not undo the marking", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  await stored(request);
  await waitFor(() => {
    expect(shown.current.sentences).toHaveLength(1);
  });
  shell.server.state.down = true;
  await act(() => markMock(request.id));
  expect(shown.current.row).toMatchObject({ status: "final" });
  expect(shown.current.sentences).toHaveLength(1);
});

test("a mark before the first read passes for no read", async () => {
  const request = mock("hsk2-mini-1");
  shell.server.state.down = true;
  vi.stubEnv("VITE_API_URL", "https://api.test");
  await act(() => signIn(shell.client, shell.me));
  const shown = renderHook(() => ({
    row: useMockResult(request.id),
    sat: useSatForms(2),
    sentences: useWritingSubmissions(request.id),
  })).result;
  // The mock is at the server, stored from another device.
  await fetch("https://api.test/mock/results", {
    method: "POST",
    headers: {
      authorization: `Bearer ${(await learnerToken()).token}`,
    },
    body: JSON.stringify(request),
  });
  await act(() => markMock(request.id));
  expect(shown.current).toEqual({
    row: undefined,
    sat: undefined,
    sentences: undefined,
  });
});

test("signing out while the marks are read is no failure", async () => {
  const request = mock("hsk2-mini-1");
  await open(request.id);
  await stored(request);
  const real = fetch;
  vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
    const sent = new Request(...args);
    if (sent.url.includes("writing_submissions")) await act(() => signOut());
    return real(sent);
  });
  await expect(markMock(request.id)).resolves.toBe("final");
});

test("marks that arrive for a learner who has left are not kept", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  await stored(request);
  const real = fetch;
  const other = `${shell.me}-other`;
  shell.server.profiles.set(other, onboarded());
  let marked = false;
  const askedAfter: string[] = [];
  vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
    const sent = new Request(...args);
    if (marked) askedAfter.push(sent.url);
    const answer = await real(sent);
    if (sent.url.endsWith("/mark"))
      await act(() => signIn(shell.client, other));
    marked ||= sent.url.endsWith("/mark");
    return answer;
  });
  await act(() => markMock(request.id));
  // Nothing of the mock is asked for in the name of who came after.
  expect(askedAfter.filter((url) => url.includes(request.id))).toEqual([]);
  await waitFor(() => {
    expect(shown.current.profile).toBeDefined();
  });
  expect(shown.current.sat).toEqual([]);
  expect(shown.current.row).toBeNull();
});

test("marking that fails rejects with the server's code", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  await stored(request);
  fail(429, "cap_reached");
  await expect(markMock(request.id)).rejects.toThrow(
    new ApiError("cap_reached"),
  );
  expect(shown.current.row).toMatchObject({ status: "marking" });
});

test("with no connection, one mock is tried and the rest wait with it", async () => {
  const request = mock("hsk2-mini-1");
  await open(request.id);
  const real = fetch;
  let tried = 0;
  vi.stubGlobal("fetch", (...args: Parameters<typeof fetch>) => {
    if (!new Request(...args).url.startsWith("https://api.test/"))
      return real(...args);
    tried++;
    return Promise.reject(new TypeError("Failed to fetch"));
  });
  offline();
  await act(() => submitMock(request));
  await act(() => submitMock(mock("hsk2-mini-2")));
  // The send that the first one set off may only now be going out.
  await waitFor(() => {
    expect(tried).toBeGreaterThan(0);
  });
  tried = 0;
  await sendAgain();
  expect(tried).toBe(1);
  expect(await unsent()).toHaveLength(2);
});

test("only the refused mock with that id is named", async () => {
  const request = mock("hsk2-mini-1");
  await open(request.id);
  const { outbox } = await currentLearner();
  // A change of another kind, refused before it.
  await act(() => outbox.add({ fn: "set_level", args: { p_level: 5 } }));
  await waitFor(async () => {
    expect(await refused()).toHaveLength(1);
  });
  fail(422, "invalid");
  await act(() => submitMock(request));
  const named = renderHook(() => ({
    this: useRefusedMock(request.id),
    other: useRefusedMock(crypto.randomUUID()),
  })).result;
  await waitFor(() => {
    expect(named.current.this).toEqual(request);
  });
  expect(named.current.other).toBeUndefined();
});

test("a mock under a quiz's id is refused", async () => {
  const id = crypto.randomUUID();
  const request = { ...mock("hsk2-mini-1"), id };
  const shown = await open(id);
  await act(() =>
    saveQuizResult({
      id,
      level: 2,
      totalItems: 1,
      correctItems: 1,
      missed: [],
      skills: ["listening"],
      asked: ["hsk2-qq-one"],
    }),
  );
  await waitFor(async () => {
    expect(await unsent()).toEqual([]);
  });
  await act(() => submitMock(request));
  await waitFor(async () => {
    expect(await refused()).toMatchObject([{ reason: "conflict" }]);
  });
  await waitFor(() => {
    expect(shown.current.row).toBeNull();
  });
});
