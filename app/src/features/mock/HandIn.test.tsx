// The end of a mock: it is stored to be sent, and its result takes the screen's
// place (docs/test-me.md §6).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { BrowserRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { button } from "../../lib/test-media";
import { HandIn } from "./HandIn";
import { paperOf } from "./paper";
import { begin, request, type Session } from "./session";
import { testForm } from "./testPaper";
import { showMock } from "./testScreen";

const submit = vi.hoisted(() => vi.fn());
vi.mock("../../data/functions", () => ({ submitMock: submit }));

const paper = paperOf(testForm);
// Each with an id of its own: one stored is not stored again.
let id = 0;
const over = (timeUp?: true): Session => ({
  ...begin(paper, `id-${String(++id)}`, "paper"),
  stage: timeUp ? { at: "done", timeUp } : { at: "done" },
});
const result = ({ resultId }: Session) => `/test/mock/results/${resultId}`;

beforeEach(() => {
  submit.mockReset();
  submit.mockResolvedValue(undefined);
  history.replaceState(null, "", "/test/mock/full");
});

async function open(session = over()) {
  const held = showMock(paper, session);
  await act(async () => {});
  // The device's copy takes a moment to go.
  await act(() => new Promise((done) => setTimeout(done, 30)));
  return held;
}

test("it is stored once, the copy dropped, and the result takes its place", async () => {
  const entries = history.length;
  const mock = over();
  const held = await open(mock);
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledWith(request(paper, mock));
  expect(held.current).toBeNull();
  // Only while it is still this tab's.
  expect(held.tab).toBeDefined();
  expect(held.drops.at(-1)).toBe(held.tab);
  expect(location.pathname).toBe(result(mock));
  expect(history.length).toBe(entries);
  // The copy it emptied itself is not one taken by another tab.
  expect(screen.queryByText("Open in another tab")).toBeNull();
});

test("nothing is dropped or left before it is stored", async () => {
  submit.mockReturnValue(new Promise(() => {}));
  const held = await open();
  expect(held.current).not.toBeNull();
  expect(location.pathname).toBe("/test/mock/full");
});

test("where the clock ended it, the address says so to the result", async () => {
  const entries = history.length;
  const mock = over(true);
  await open(mock);
  expect(location.pathname).toBe(result(mock));
  expect(history.length).toBe(entries);
  expect((history.state as { usr: unknown }).usr).toEqual({ timeUp: true });
});

test("handed in by the learner, the address says nothing of the clock", async () => {
  await open();
  expect((history.state as { usr: unknown }).usr).toBeNull();
});

function alone(session: Session, drop: () => Promise<void>) {
  return (
    <BrowserRouter>
      <HandIn
        paper={paper}
        session={session}
        timeUp={false}
        drop={drop}
        onBack={() => {}}
      />
    </BrowserRouter>
  );
}

test("a copy that will not go does not keep the result away", async () => {
  const mock = over();
  render(alone(mock, () => Promise.reject(new Error("no"))));
  await act(async () => {});
  expect(screen.queryByRole("alert")).toBeNull();
  expect(location.pathname).toBe(result(mock));
});

test("asked for twice at once, it is stored once", async () => {
  render(<StrictMode>{alone(over(), () => Promise.resolve())}</StrictMode>);
  await act(async () => {});
  expect(submit).toHaveBeenCalledTimes(1);
});

test("a mock that could not be stored is kept, and tried again", async () => {
  submit.mockRejectedValueOnce(new Error("full"));
  const mock = over();
  const held = await open(mock);
  expect(screen.getByRole("alert").textContent).toBe(
    "This mock could not be saved on this device.",
  );
  expect(held.current).not.toBeNull();
  fireEvent.click(button("Try again"));
  await act(async () => {});
  await act(() => new Promise((done) => setTimeout(done, 30)));
  expect(submit).toHaveBeenCalledTimes(2);
  expect(held.current).toBeNull();
  expect(location.pathname).toBe(result(mock));
});
