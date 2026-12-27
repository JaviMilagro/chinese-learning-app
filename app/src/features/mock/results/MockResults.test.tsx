// The score report against the stand-in server: the marking is asked for by
// itself, once, and again after a failure or an outage.

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { ApiError, NoAnswer } from "../../../data/api";
import { signIn } from "../../../data/fake-supabase";
import { markMock, submitMock } from "../../../data/functions";
import { onboarded, setUpShell } from "../../../data/test-shell";
import { mockResultRoutes } from "./routes";

// Spied on, each still doing what it does until a test says otherwise.
vi.mock("../../../data/functions", { spy: true });
afterEach(() => {
  vi.mocked(markMock).mockReset();
});

const shell = setUpShell("mock-results");

const marks = () =>
  shell.server.calls.filter(
    (call) => call.path.endsWith("/mark") && call.method === "POST",
  );
const looks = () =>
  shell.server.calls.filter(
    (call) => call.path.endsWith("/mark") && call.method === "GET",
  );
const network = (online: boolean) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  act(() => {
    dispatchEvent(new Event(online ? "online" : "offline"));
  });
};

// Submits a full mock as a learner who is signed in, and returns its id.
async function submitted(
  answers: { itemId: string; answer: string }[],
  formId = "hsk2-full-1",
) {
  vi.stubEnv("VITE_API_URL", "https://api.test");
  shell.server.profiles.set(shell.me, onboarded());
  await act(() => signIn(shell.client, shell.me));
  const id = crypto.randomUUID();
  await act(() =>
    submitMock({
      id,
      level: 2,
      length: formId.includes("-mini-") ? "mini" : "full",
      delivery: "paper",
      formId,
      answers,
    }),
  );
  return id;
}

// A full mock that the server has stored and that waits to be marked.
async function waiting() {
  // A sentence, so that the result waits to be marked.
  const id = await submitted([{ itemId: "one", answer: "我很好。" }]);
  await waitFor(() => {
    expect(shell.server.results(shell.me).has(id)).toBe(true);
  });
  const row = shell.server.results(shell.me).get(id);
  if (!row) throw new Error("not stored");
  return { id, row };
}

function open(id: string) {
  const router = createMemoryRouter(
    [...mockResultRoutes, { path: "/test", element: <p>Test Me</p> }],
    { initialEntries: [`/test/mock/results/${id}`] },
  );
  const view = render(<RouterProvider router={router} />);
  return Object.assign(router, { unmount: view.unmount });
}
const said = (text: string | RegExp) => screen.findByText(text);

test("a result that waits is marked and shown, with one request", async () => {
  const { id } = await waiting();
  const router = open(id);
  await said("Passed");
  expect(marks()).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Done" }), { detail: 1 });
  await said("Test Me");
  expect(router.state.location.search).toBe("?tab=mock");
});

test.each([
  ["provider_unavailable", "Writing could not be marked yet."],
  ["cap_reached", /Today's markings are used up/],
])("a marking refused (%s) says so", async (code, text) => {
  const { id, row } = await waiting();
  shell.server.state.apiError = { status: 503, code };
  open(id);
  await said(text);
  expect(row.status).toBe("marking");
});

test("Try again asks once more", async () => {
  const { id } = await waiting();
  shell.server.state.apiError = { status: 503, code: "provider_unavailable" };
  open(id);
  const again = await screen.findByRole("button", { name: "Try again" });
  shell.server.state.apiError = null;
  fireEvent.click(again, { detail: 1 });
  await said("Passed");
});

test("offline nothing is asked, and the connection coming back asks", async () => {
  const { id } = await waiting();
  network(false);
  open(id);
  await said("Writing can be marked when you're back online.");
  expect(marks()).toHaveLength(0);
  network(true);
  await said("Passed");
  expect(marks()).toHaveLength(1);
});

// A marking that has not answered.
const pending = () => new Promise<"final">(() => {});
const refused = () =>
  Promise.reject<"final">(new ApiError("provider_unavailable", undefined));
const line = () => screen.getByRole("status");

test("coming back while the marking runs asks no second time", async () => {
  const { id } = await waiting();
  const asked = vi.mocked(markMock).mockImplementation(pending);
  const first = open(id);
  await said("Writing is being marked…");
  first.unmount();
  open(id);
  await said("Writing is being marked…");
  expect(asked).toHaveBeenCalledTimes(1);
});

test("after Try again it is being marked, with no button", async () => {
  const { id } = await waiting();
  vi.mocked(markMock)
    .mockImplementationOnce(refused)
    .mockImplementation(pending);
  open(id);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }), {
    detail: 1,
  });
  await said("Writing is being marked…");
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test("another result in the same place starts with nothing of this one's", async () => {
  const first = await waiting();
  const second = await waiting();
  vi.mocked(markMock)
    .mockImplementationOnce(refused)
    .mockImplementation(pending);
  const router = open(first.id);
  await said("Writing could not be marked yet.");
  await act(() => router.navigate(`/test/mock/results/${second.id}`));
  await waitFor(() => {
    expect(line().textContent).toBe("Writing is being marked…");
  });
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

const capped = (ahead: number) => {
  const free = new Date(Date.now() + ahead).toISOString();
  vi.mocked(markMock).mockRejectedValue(new ApiError("cap_reached", free));
};
const button = () => screen.queryByRole("button", { name: "Try again" });

test("a used-up cap says when, and offers Try again from that time on", async () => {
  const { id } = await waiting();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  capped(3_600_000);
  open(id);
  await said(/can be marked from \w+,? \d+:\d\d/);
  expect(button()).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(3_500_000));
  expect(button()).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(100_000));
  expect(line().textContent).toBe("Writing can be marked now.");
  expect(button()).not.toBeNull();
  vi.useRealTimers();
});

test("a cap whose time is already past is still said, with Try again", async () => {
  const { id } = await waiting();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  capped(-1000);
  open(id);
  await screen.findByRole("button", { name: "Try again" });
  // A timer set for a time already past would have run by now.
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(line().textContent).toContain("Today's markings are used up.");
  vi.useRealTimers();
});

test("a mock the clock handed in says so above the score", async () => {
  const { id } = await waiting();
  const router = open(id);
  await said("Passed");
  expect(screen.queryByText(/Time’s up/)).toBeNull();
  await act(() =>
    router.navigate(`/test/mock/results/${id}`, {
      replace: true,
      state: { timeUp: true },
    }),
  );
  const notice = screen.getByText("Time’s up. Your answers were handed in.");
  const score = screen.getByText("Passed");
  expect(
    notice.compareDocumentPosition(score) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test("a mock the server refused is named at its address", async () => {
  shell.server.state.apiError = { status: 422, code: "invalid" };
  open(await submitted([]));
  await said("This HSK 2 full mock could not be saved.");
  expect(screen.getByText("HSK 2 · Full mock")).not.toBeNull();
});

test("a mock still to be sent says which mock it is", async () => {
  // The server cannot take it, so it stays on the device.
  shell.server.state.apiError = { status: 503, code: "provider_unavailable" };
  const id = await submitted([{ itemId: "one", answer: "B" }]);
  open(id);
  await said(/^Saved on this phone/);
  expect(screen.getByText("HSK 2 · Full mock")).not.toBeNull();
});

const LEAVE = "You can leave this screen. Your result will be here.";
// Moves the looks' clock on, 5 s at a time, each look given real time to end:
// only their interval is faked, so that the device and the server still answer.
async function later(ms: number) {
  for (let passed = 0; passed < ms; passed += 5_000) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(5_000, ms - passed)));
    await act(() => new Promise((done) => setTimeout(done, 50)));
  }
}
const failure = () => screen.queryByText("Writing could not be marked yet.");

// A result that another request is marking, on the screen.
async function marking() {
  const made = await waiting();
  shell.server.state.marking = true;
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  open(made.id);
  return made;
}
// The other request ends well.
const marked = (row: object) => {
  Object.assign(row, { status: "final", total: 200, passed: true });
  shell.server.state.marking = false;
};

test("asked while another marks it, it is being marked until the result is there", async () => {
  const { row } = await marking();
  await said(LEAVE);
  expect(line().textContent).toBe("Writing is being marked…");
  await later(15_000);
  expect(failure()).toBeNull();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  // At once, and then every 5 s.
  expect(looks().length).toBeGreaterThanOrEqual(3);
  expect(looks().length).toBeLessThanOrEqual(5);
  marked(row);
  await later(5_000);
  await said("Passed");
  const asked = looks().length;
  await later(30_000);
  expect(looks()).toHaveLength(asked);
  expect(marks()).toHaveLength(1);
});

test("a marking that ends badly is said to have failed, after two looks", async () => {
  await marking();
  await said(LEAVE);
  shell.server.state.marking = false;
  // One refusal can come from a server that is waking up.
  await later(5_000);
  expect(failure()).toBeNull();
  await later(5_000);
  await said("Writing could not be marked yet.");
  expect(screen.getByRole("button", { name: "Try again" })).not.toBeNull();
  const asked = looks().length;
  await later(30_000);
  expect(looks()).toHaveLength(asked);
  expect(marks()).toHaveLength(1);
});

test.each([
  ["no answer came", new NoAnswer() as Error],
  ["something else answered", new ApiError("provider_unavailable") as Error],
])("asked, and %s while it is being marked: no failure", async (_, error) => {
  vi.mocked(markMock).mockRejectedValue(error);
  await marking();
  await later(15_000);
  expect(line().textContent).toBe("Writing is being marked…");
  expect(failure()).toBeNull();
});

test("a hidden page is not looked for", async () => {
  const { row } = await marking();
  await said(LEAVE);
  const seen = vi.spyOn(document, "visibilityState", "get");
  seen.mockReturnValue("hidden");
  const asked = looks().length;
  marked(row);
  await later(20_000);
  expect(looks()).toHaveLength(asked);
  seen.mockReturnValue("visible");
  await later(5_000);
  await said("Passed");
});

test("a mini mock still to be sent is not called full", async () => {
  shell.server.state.apiError = { status: 503, code: "provider_unavailable" };
  const id = await submitted([], "hsk2-mini-1");
  open(id);
  await said(/^Saved on this phone/);
  expect(screen.getByText("HSK 2 · Mini mock")).not.toBeNull();
});
