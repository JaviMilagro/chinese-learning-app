// A finished mock: docs/contracts/app.md, A finished mock.

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ApiError } from "./api";
import { signIn } from "./fake-supabase";
import {
  MARK_LIMIT_MS,
  markMock,
  submitMock,
  useMockResult,
  useProfile,
  useSatForms,
  useWritingSubmissions,
  type MockRequest,
} from "./functions";
import { currentLearner } from "./learner";
import { onboarded, setUpShell } from "./test-shell";

const shell = setUpShell("mock");

const mock = (formId: string): MockRequest => ({
  id: crypto.randomUUID(),
  level: 2,
  length: "mini",
  delivery: "computer",
  formId,
  answers: [{ itemId: "one", answer: null }],
});

async function open(id: string) {
  vi.stubEnv("VITE_API_URL", "https://api.test");
  shell.server.profiles.set(shell.me, onboarded());
  await act(() => signIn(shell.client, shell.me));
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
const sentence = (id: string) => {
  shell.server.submissions(shell.me).set(`${id} one`, {
    test_result_id: id,
    item_id: "one",
    answer_text: "我很好。",
    feedback: null,
  });
};

test("a mock waits in the outbox and is sent with the same id", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  expect(shown.current.row).toBeNull();
  shell.server.state.apiError = { status: 503, code: "provider_unavailable" };
  sentence(request.id);
  await act(() => submitMock(request));
  await waitFor(() => {
    expect(shown.current.row).toBe("waiting");
  });
  expect(shown.current.sat).toEqual(["hsk2-mini-1"]);

  shell.server.state.apiError = null;
  await sendAgain();
  await waitFor(() => {
    expect(shown.current.row).toMatchObject({ status: "marking" });
  });
  expect(posts().map((c) => c.body)).toEqual([request]);
  expect(shown.current.sat).toEqual(["hsk2-mini-1"]);
  expect(shown.current.sentences).toEqual([
    { itemId: "one", answerText: "我很好。", feedback: null },
  ]);
});

// An unknown paper is what a server behind the app answers.
test.each([
  [404, "not_found", "waiting"],
  [422, "invalid", null],
  [409, "conflict", null],
  [403, "level_locked", null],
])("a %i from the server leaves the mock %s", async (status, code, left) => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  shell.server.state.apiError = { status, code };
  await act(() => submitMock(request));
  await sendAgain();
  await waitFor(() => {
    expect(shown.current.row).toBe(left);
  });
});

test("the papers sat are oldest first, without repeating a waiting one", async () => {
  const first = mock("hsk2-mini-2");
  const second = mock("hsk2-mini-1");
  const shown = await open(second.id);
  await act(() => submitMock(first));
  await waitFor(() => {
    expect(posts()).toHaveLength(1);
  });
  shell.server.state.apiError = { status: 503, code: "provider_unavailable" };
  await act(() => submitMock(second));
  await act(() => submitMock(second));
  await waitFor(() => {
    expect(shown.current.sat).toEqual(["hsk2-mini-2", "hsk2-mini-1"]);
  });
});

test("marking stores the row and its marks before it resolves", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  sentence(request.id);
  await act(() => submitMock(request));
  await waitFor(() => {
    expect(shown.current.sentences).toHaveLength(1);
  });
  const limits = vi.spyOn(AbortSignal, "timeout");
  await act(() => markMock(request.id));
  expect(limits).toHaveBeenCalledWith(MARK_LIMIT_MS);
  expect(shown.current.row).toMatchObject({ status: "final" });
  expect(shown.current.sentences?.[0]?.feedback).toEqual({});

  // A read that began before the marking ended.
  Object.assign(shell.server.results(shell.me).get(request.id) ?? {}, {
    status: "marking",
  });
  sentence(request.id);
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

test("marking that fails rejects with the server's code", async () => {
  const request = mock("hsk2-mini-1");
  const shown = await open(request.id);
  await act(() => submitMock(request));
  await waitFor(() => {
    expect(shown.current.row).toMatchObject({ status: "marking" });
  });
  shell.server.state.apiError = { status: 429, code: "cap_reached" };
  await expect(markMock(request.id)).rejects.toThrow(
    new ApiError("cap_reached"),
  );
  expect(shown.current.row).toMatchObject({ status: "marking" });
});
