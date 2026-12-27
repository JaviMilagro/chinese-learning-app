// A talk, from its start to its finish (docs/talk-to-me.md §4.2).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { api, ApiError } from "../../data/api";
import { signIn } from "../../data/fake-supabase";
import { onboarded, setUpShell } from "../../data/test-shell";
import { loadSdk, startCall, type CallEvents } from "./agent";
import { englishHelp } from "./englishHelp";
import { talkRoutes } from "./routes";

vi.mock("../../data/api", async (original) => ({
  ...(await original<object>()),
  api: { startTalk: vi.fn(), finishTalk: vi.fn() },
}));
vi.mock("./agent", () => ({ startCall: vi.fn(), loadSdk: vi.fn() }));

const shell = setUpShell("live");

const connection = {
  conversationToken: "token",
  dynamicVariables: {},
  firstMessage: "你好！",
  speed: 1,
};
const started = { sessionId: "s", connection, maxSeconds: 300 };
// What happened, in order.
let log: string[] = [];
let on: CallEvents;
const call = {
  id: "conv_1",
  mute: vi.fn(),
  hangUp: vi.fn(() => {
    log.push("hang up");
    return Promise.resolve(undefined);
  }),
};

beforeEach(() => {
  log = [];
  vi.mocked(api.startTalk).mockReset().mockResolvedValue(started);
  vi.mocked(api.finishTalk)
    .mockReset()
    .mockImplementation(() => {
      log.push("finish");
      return Promise.resolve({ feedback: null, reason: "too_short" });
    });
  vi.mocked(startCall)
    .mockReset()
    .mockImplementation((_, events) => {
      on = events;
      return Promise.resolve(call);
    });
  vi.mocked(loadSdk).mockReset();
  // jsdom has none.
  Element.prototype.scrollIntoView = vi.fn();
  call.mute.mockClear();
  call.hangUp.mockClear();
});

async function open(address = "/talk/live") {
  shell.server.profiles.set(shell.me, onboarded());
  await act(async () => {
    await signIn(shell.client, shell.me);
  });
  const router = createMemoryRouter(
    [...talkRoutes.filter(({ path }) => path === "/talk/live"), elsewhere],
    { initialEntries: [address] },
  );
  render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
  return router;
}
const elsewhere = { path: "*", element: null };

const click = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const says = (text: string) =>
  vi.waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent(text);
  });
const lines = () =>
  screen.queryAllByRole("listitem").map((line) => line.textContent);
const turn = (speaker: "agent" | "user", zh: string) => {
  act(() => {
    on.turn({ speaker, zh });
  });
};
// What the finish of the only talk was sent.
const finished = () => {
  expect(api.finishTalk).toHaveBeenCalledTimes(1);
  const [id, body] = vi.mocked(api.finishTalk).mock.calls[0] ?? [];
  expect(id).toBe(vi.mocked(api.startTalk).mock.calls[0]?.[0].id);
  return body;
};

test("a free talk is started once, shown as it goes, and finished on End", async () => {
  const router = await open();
  await says("Listening to you");
  expect(api.startTalk).toHaveBeenCalledTimes(1);
  expect(api.startTalk).toHaveBeenCalledWith({
    id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
    level: 2,
    topicId: null,
    englishHelp: englishHelp(2, null),
  });
  expect(vi.mocked(startCall).mock.calls[0]?.[0]).toBe(connection);
  expect(screen.getByRole("heading")).toHaveTextContent("小雅 · HSK 2");
  turn("agent", "你好！你今天忙吗？");
  turn("user", "我很忙");
  expect(lines()).toEqual(["小雅: 你好！你今天忙吗？", "You: 我很忙"]);
  act(() => {
    on.cut("你好！你今天忙吗？", "你好！");
    // One that was never shown changes nothing.
    on.cut("再见", "再");
    on.speaking(true);
  });
  expect(lines()[0]).toBe("小雅: 你好！");
  await says("小雅 is speaking");
  act(() => {
    on.speaking(false);
  });
  click("Mute");
  expect(call.mute).toHaveBeenLastCalledWith(true);
  await says("Muted");
  click("Unmute");
  expect(call.mute).toHaveBeenLastCalledWith(false);
  await says("Listening to you");
  expect(log).toEqual([]);
  click("End");
  await vi.waitFor(() => {
    expect(log).toEqual(["hang up", "finish"]);
  });
  expect(router.state.location.pathname).toBe("/talk");
  expect(finished()).toEqual({
    conversationId: "conv_1",
    turns: [
      { speaker: "agent", zh: "你好！", asrLowConfidence: false },
      { speaker: "user", zh: "我很忙", asrLowConfidence: false },
    ],
  });
});

test("a turn is sent as the server takes one, and no more than 200", async () => {
  await open();
  await says("Listening to you");
  turn("user", `好\0\uD800${"𠀀".repeat(600)}`);
  for (let at = 0; at < 210; at++) turn("user", "好");
  click("Back to Talk To Me");
  await vi.waitFor(() => {
    expect(api.finishTalk).toHaveBeenCalled();
  });
  const sent = finished()?.turns ?? [];
  expect(sent).toHaveLength(200);
  expect(sent[0]?.zh).toBe(`好\uFFFD${"𠀀".repeat(498)}`);
});

test("a topic names the screen and goes with the start", async () => {
  await open("/talk/live?topic=l2_route");
  await says("Listening to you");
  expect(vi.mocked(api.startTalk).mock.calls[0]?.[0].topicId).toBe("l2_route");
  await vi.waitFor(() => {
    expect(screen.getByRole("heading")).not.toHaveTextContent("小雅");
  });
});

test("left before the server has answered, the talk is finished once it has", async () => {
  let answer: (value: typeof started) => void = () => undefined;
  vi.mocked(api.startTalk).mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  await open();
  await vi.waitFor(() => {
    expect(api.startTalk).toHaveBeenCalled();
  });
  click("End");
  expect(api.finishTalk).not.toHaveBeenCalled();
  await act(async () => {
    answer(started);
    await Promise.resolve();
  });
  expect(startCall).not.toHaveBeenCalled();
  expect(finished()).toEqual({ conversationId: null, turns: [] });
});

test("left while the call connects, it is hung up and then finished", async () => {
  let connect: (value: typeof call) => void = () => undefined;
  vi.mocked(startCall).mockReturnValue(
    new Promise((resolve) => {
      connect = resolve;
    }),
  );
  await open();
  await vi.waitFor(() => {
    expect(startCall).toHaveBeenCalled();
  });
  await says("Connecting…");
  expect(screen.getByRole("button", { name: "Mute" })).toBeDisabled();
  click("End");
  expect(log).toEqual([]);
  await act(async () => {
    connect(call);
    await Promise.resolve();
  });
  await vi.waitFor(() => {
    expect(log).toEqual(["hang up", "finish"]);
  });
  expect(finished()?.conversationId).toBe("conv_1");
});

test("with the day's talks used, it says so and finishes nothing", async () => {
  vi.mocked(api.startTalk).mockRejectedValue(new ApiError("cap_reached"));
  await open();
  await says("No more talks can be started today.");
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  click("Done");
  expect(api.finishTalk).not.toHaveBeenCalled();
});

test("a start that fails gives its time back, and can be tried again", async () => {
  vi.mocked(api.startTalk).mockRejectedValueOnce(
    new ApiError("provider_unavailable"),
  );
  await open();
  await says("Talk To Me could not start.");
  expect(finished()).toEqual({ conversationId: null, turns: [] });
  click("Try again");
  await says("Listening to you");
  const [first, second] = vi.mocked(api.startTalk).mock.calls;
  expect(second?.[0].id).not.toBe(first?.[0].id);
});

test("a call that cannot connect is finished without one", async () => {
  vi.mocked(startCall).mockRejectedValue(new Error("no microphone"));
  await open();
  await says("Talk To Me could not start.");
  await vi.waitFor(() => {
    expect(api.finishTalk).toHaveBeenCalled();
  });
  expect(finished()).toEqual({ conversationId: null, turns: [] });
});

test("where the SDK cannot be loaded, no time is booked and Reload is the way", async () => {
  vi.mocked(loadSdk).mockRejectedValue(new TypeError("Failed to fetch"));
  await open();
  await says("Talk To Me could not start.");
  expect(api.startTalk).not.toHaveBeenCalled();
  expect(api.finishTalk).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  // As the build's loader says it.
  act(() => {
    dispatchEvent(new Event("vite:preloadError"));
  });
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test.each([
  [false, "The talk has ended."],
  [true, "The connection was lost."],
])(
  "a call that ends by itself (fault: %s) is finished",
  async (fault, text) => {
    await open();
    await says("Listening to you");
    act(() => {
      on.ended(fault);
    });
    await says(text);
    await vi.waitFor(() => {
      expect(log).toEqual(["hang up", "finish"]);
    });
    expect(screen.queryByRole("button", { name: "Try again" }) !== null).toBe(
      fault,
    );
    click("Done");
    // Lets whatever leaving started run to its end.
    await act(() => new Promise((done) => setTimeout(done)));
    expect(api.finishTalk).toHaveBeenCalledTimes(1);
  },
);

test("a call that ends while it connects stays ended", async () => {
  vi.mocked(startCall).mockImplementation((_, events) => {
    events.ended(false);
    return Promise.resolve(call);
  });
  await open();
  await says("The talk has ended.");
  await act(() => new Promise((done) => setTimeout(done)));
  expect(screen.getByRole("status")).toHaveTextContent("The talk has ended.");
});

test("the second click of a double click on End leaves nothing more", async () => {
  const router = await open();
  await says("Listening to you");
  fireEvent.click(screen.getByRole("button", { name: "End" }), { detail: 2 });
  expect(router.state.location.pathname).toBe("/talk/live");
});
