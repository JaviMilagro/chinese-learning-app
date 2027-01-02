// The score report against the stand-in server: the marking is asked for by
// itself, once, and again after a failure or an outage.

import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { ApiError, NoAnswer, ServerError } from "../../../data/api";
import { signIn } from "../../../data/fake-supabase";
import { lookAtMarking, markMock, submitMock } from "../../../data/functions";
import { onboarded, setUpShell, shownStored } from "../../../data/test-shell";
import { useMarking } from "./marking";
import { mockResultRoutes } from "./routes";
import { WAKING } from "../../../data/open";
import { sleepingServer } from "../../../data/test-sleeping";

// Spied on, each still doing what it does until a test says otherwise.
vi.mock("../../../data/functions", { spy: true });
afterEach(() => {
  vi.mocked(markMock).mockReset();
  vi.mocked(lookAtMarking).mockReset();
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
  await shownStored(id);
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

// Only the looks' interval, before the screen that starts it.
const fakeLooks = () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
};
const serverSays = (code: "provider_unavailable" | "internal") =>
  new ServerError(code);
// The server's error, then one look that says the same: the marking failed.
async function failed() {
  await later(5_000);
  await said("Writing could not be marked yet.");
}

test("a marking refused twice says so, the second time 5 s later", async () => {
  const { id, row } = await waiting();
  shell.server.state.apiError = { status: 503, code: "provider_unavailable" };
  fakeLooks();
  open(id);
  await said("Writing is being marked…");
  // Never at once.
  await later(4_000);
  expect(looks()).toHaveLength(0);
  expect(failure()).toBeNull();
  await later(1_000);
  await said("Writing could not be marked yet.");
  expect(row.status).toBe("marking");
});

test("a used-up cap is said, and not looked into", async () => {
  const { id } = await waiting();
  shell.server.state.apiError = { status: 503, code: "cap_reached" };
  fakeLooks();
  open(id);
  await said(/Today's markings are used up/);
  await later(15_000);
  expect(looks()).toHaveLength(0);
  expect(line().textContent).toContain("Today's markings are used up");
});

test("Try again asks once more", async () => {
  const { id } = await waiting();
  shell.server.state.apiError = { status: 503, code: "provider_unavailable" };
  fakeLooks();
  open(id);
  await said("Writing is being marked…");
  await failed();
  // Refused again, it counts from the start.
  fireEvent.click(screen.getByRole("button", { name: "Try again" }), {
    detail: 1,
  });
  await said("Writing is being marked…");
  await waitFor(() => {
    expect(marks()).toHaveLength(2);
  });
  await later(1_000);
  expect(failure()).toBeNull();
  await failed();
  shell.server.state.apiError = null;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }), {
    detail: 1,
  });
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
  Promise.reject<"final">(serverSays("provider_unavailable"));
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
  fakeLooks();
  open(id);
  await said("Writing is being marked…");
  await failed();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }), {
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
  fakeLooks();
  const router = open(first.id);
  await said("Writing is being marked…");
  await failed();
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
  const looked = vi.mocked(lookAtMarking);
  open(id);
  await screen.findByRole("button", { name: "Try again" });
  // A timer set for a time already past would have run by now.
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(looked).not.toHaveBeenCalled();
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

// A result that another request is marking, on the screen.
async function marking() {
  const made = await waiting();
  shell.server.state.marking = true;
  fakeLooks();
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
  const { row } = await marking();
  await said(LEAVE);
  shell.server.state.marking = false;
  // One refusal is not enough.
  await later(5_000);
  expect(failure()).toBeNull();
  await later(5_000);
  await said("Writing could not be marked yet.");
  expect(screen.getByRole("button", { name: "Try again" })).not.toBeNull();
  // It goes on looking, so that a wrong "failed" puts itself right.
  shell.server.state.marking = true;
  await later(5_000);
  await said(LEAVE);
  marked(row);
  await later(5_000);
  await said("Passed");
  expect(marks()).toHaveLength(1);
});

test("two refusals with the server marking between them are no failure", async () => {
  await marking();
  await said(LEAVE);
  for (const refusing of [true, false, true]) {
    shell.server.state.marking = !refusing;
    await later(5_000);
  }
  expect(failure()).toBeNull();
});

// Everything the server does not say itself: none of it fails a marking.
const page = () =>
  new Response("<h1>Bad gateway</h1>", {
    status: 502,
    headers: { "content-type": "text/html" },
  });
const serverError = (status: number, code: string) => () =>
  Response.json({ error: { code, message: "no" } }, { status });

test.each([
  ["a proxy's 502 page", page],
  ["a 401 of the server", serverError(401, "not_signed_in")],
  ["a 500 of the server", serverError(500, "internal")],
  [
    "no answer",
    (): Response => {
      throw new TypeError("Failed to fetch");
    },
  ],
])(
  "%s, to the asking and to the looks, while it is marked: no failure",
  async (_, answer) => {
    const { id, row } = await waiting();
    const stand = globalThis.fetch;
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((input, init) =>
        typeof input === "string" && input.endsWith("/mark")
          ? Promise.resolve().then(answer)
          : stand(input, init),
      );
    fakeLooks();
    open(id);
    await said("Writing is being marked…");
    await later(20_000);
    expect(line().textContent).toBe("Writing is being marked…");
    expect(failure()).toBeNull();
    // Nothing has said that it is being marked: nobody is told to leave.
    expect(screen.queryByText(LEAVE)).toBeNull();
    spy.mockRestore();
    marked(row);
    await later(5_000);
    await said("Passed");
  },
);

test("an asking that got no answer counts for nothing", async () => {
  vi.mocked(markMock).mockRejectedValue(new NoAnswer());
  await marking();
  await said("Writing is being marked…");
  shell.server.state.marking = false;
  await later(5_000);
  expect(failure()).toBeNull();
  await later(5_000);
  await said("Writing could not be marked yet.");
});

// An asking that is answered by hand.
function held() {
  let refuse = () => {};
  vi.mocked(markMock).mockImplementation(
    () =>
      new Promise((_, reject) => {
        refuse = () => {
          reject(serverSays("provider_unavailable"));
        };
      }),
  );
  return () =>
    act(() => {
      refuse();
      return Promise.resolve();
    });
}

test("while our asking is out, it is what tells of a failure", async () => {
  const { id } = await waiting();
  const refuse = held();
  fakeLooks();
  open(id);
  await said("Writing is being marked…");
  // The server has not had it yet: every look says nothing marks it.
  await later(22_000);
  expect(looks().length).toBeGreaterThanOrEqual(3);
  expect(failure()).toBeNull();
  await refuse();
  // Its own refusal is one; the second is a look, 5 s after it and no sooner.
  const asked = looks().length;
  await later(4_000);
  expect(looks()).toHaveLength(asked);
  expect(failure()).toBeNull();
  await later(1_000);
  await said("Writing could not be marked yet.");
});

test("no look is sent while one is out", async () => {
  vi.mocked(lookAtMarking).mockImplementation(() => new Promise(() => {}));
  await marking();
  await later(20_000);
  expect(lookAtMarking).toHaveBeenCalledTimes(1);
});

test("coming back to a marking says at once that one may leave", async () => {
  const { id } = await marking();
  await said(LEAVE);
  fireEvent.click(screen.getByRole("button", { name: "Done" }), { detail: 1 });
  await said("Test Me");
  vi.mocked(markMock).mockImplementation(pending);
  open(id);
  await said(LEAVE);
});

test("leaving the report ends its looks", async () => {
  await marking();
  await said(LEAVE);
  fireEvent.click(screen.getByRole("button", { name: "Done" }), { detail: 1 });
  await said("Test Me");
  const asked = looks().length;
  await later(20_000);
  expect(looks()).toHaveLength(asked);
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

test("a marking that cannot be had now is said, and not looked into", async () => {
  const { id } = await waiting();
  shell.server.state.apiError = { status: 503, code: "not_available" };
  fakeLooks();
  open(id);
  await said("Writing cannot be marked now.");
  await later(15_000);
  expect(looks()).toHaveLength(0);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test("a closed marking is forgotten with its report, and asked for again", async () => {
  const { id } = await waiting();
  shell.server.state.apiError = { status: 503, code: "not_available" };
  const router = open(id);
  await said("Writing cannot be marked now.");
  fireEvent.click(screen.getByRole("button", { name: "Done" }), { detail: 1 });
  await said("Test Me");
  // Nothing is held of it, as the Mock tab would read it.
  const tab = renderHook(() => useMarking(id));
  expect(tab.result.current?.at).not.toBe("closed");
  tab.unmount();
  shell.server.state.apiError = null;
  await act(() => router.navigate(`/test/mock/results/${id}`));
  await said("Passed");
  expect(marks()).toHaveLength(2);
});

// docs/contracts/app.md, A server that sleeps.
test("a mock not yet sent says that the server wakes", async () => {
  shell.server.state.offline = true;
  sleepingServer();
  shell.server.profiles.set(shell.me, onboarded());
  shell.server.state.offline = false;
  await act(() => signIn(shell.client, shell.me));
  shell.server.state.offline = true;
  const id = crypto.randomUUID();
  await act(() =>
    submitMock({
      id,
      level: 2,
      length: "full",
      delivery: "paper",
      formId: "hsk2-full-1",
      answers: [],
    }),
  );
  open(id);
  expect(
    await screen.findByText(`Saved on this phone. ${WAKING}`, undefined, {
      timeout: 5000,
    }),
  ).toBeDefined();
});
