// The mock under way: one for each learner, on the device (docs/test-me.md §10,
// docs/contracts/app.md).

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { signIn } from "./fake-supabase";
import { useExamSession } from "./functions";
import { currentLearner, forgetLearner } from "./learner";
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

test("a save under way as the learner is closed does not fail", async () => {
  await open();
  const learner = await currentLearner();
  const saving = learner.setExam(JSON.stringify(session));
  // As a change of user does.
  learner.close();
  await expect(saving).resolves.toBeUndefined();
});
