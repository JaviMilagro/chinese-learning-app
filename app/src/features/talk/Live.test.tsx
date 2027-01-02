// A talk, from its start to its finish (docs/talk-to-me.md §4.2).

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { StrictMode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import * as account from "../../data/account";
import { api, ApiError } from "../../data/api";
import { signIn } from "../../data/fake-supabase";
import { openTalks, setTalk } from "../../data/functions";
import { currentLearner } from "../../data/learner";
import { onboarded, setUpShell } from "../../data/test-shell";
import { sleepingServer } from "../../data/test-sleeping";
import { loadSdk, startCall, type CallEvents } from "./agent";
import { clockTime } from "../../lib/format";
import { englishHelp } from "./englishHelp";
import { finishKept, holdTalk } from "./finish";
import { talkRoutes } from "./routes";
import { forgetTap, tapTalk } from "./tap";
import { openerOf, startersOf, topicsOf } from "./topics";

vi.mock("../../data/api", async (original) => ({
  ...(await original<object>()),
  api: { startTalk: vi.fn(), finishTalk: vi.fn(), pinyinOf: vi.fn() },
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
  askHelp: vi.fn(() => true),
  askStarter: vi.fn(() => true),
  hangUp: vi.fn(() => {
    log.push("hang up");
    return Promise.resolve(undefined);
  }),
};

// The microphone, as the browser gives it.
const track = { stop: vi.fn() };
const stream = { getTracks: () => [track] } as unknown as MediaStream;
const getUserMedia = vi.fn<() => Promise<MediaStream>>();
const microphone = (media: object | undefined) => {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: media,
  });
};

beforeEach(() => {
  // jsdom scrolls nothing and has no such method.
  Element.prototype.scrollIntoView = vi.fn();
  log = [];
  getUserMedia.mockReset().mockResolvedValue(stream);
  microphone({ getUserMedia });
  track.stop.mockClear();
  vi.mocked(api.startTalk).mockReset().mockResolvedValue(started);
  // No answer, so that a turn is its characters alone unless a test says.
  vi.mocked(api.pinyinOf)
    .mockReset()
    .mockRejectedValue(new ApiError("provider_unavailable"));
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
  // As after a tap on Start.
  tapTalk();
  call.mute.mockClear();
  call.askHelp.mockReset().mockReturnValue(true);
  call.askStarter.mockReset().mockReturnValue(true);
  call.hangUp.mockClear();
});

async function learner(profile: object = {}) {
  shell.server.profiles.set(shell.me, { ...onboarded(), ...profile });
  await act(async () => {
    await signIn(shell.client, shell.me);
  });
}

function show(address = "/talk/live") {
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
async function open(address = "/talk/live", profile?: object) {
  await learner(profile);
  return show(address);
}
// Lets whatever was started run to its end.
const settled = () => act(() => new Promise((done) => setTimeout(done)));
const startSent = () => vi.mocked(api.startTalk).mock.calls[0]?.[0];
const openIds = async () => (await openTalks()).map((talk) => talk.id);
const elsewhere = { path: "*", element: null };

const click = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const says = (text: string) =>
  vi.waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent(text);
  });
const seen = (text: string) =>
  vi.waitFor(() => {
    expect(screen.getByText(text)).toBeDefined();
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
  // Nothing said, such as a laugh the SDK strips, is no turn.
  turn("agent", " ");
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
  // The feedback stands in the ended call's place.
  await seen("Chat was too short for feedback.");
  expect(router.state.location.pathname).toBe("/talk/live");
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
  vi.mocked(api.startTalk).mockRejectedValue(
    new ApiError("cap_reached", "2030-01-01T00:00:00Z"),
  );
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

test("a call the tutor ends goes to the feedback", async () => {
  await open();
  await says("Listening to you");
  act(() => {
    on.ended(false);
  });
  await seen("Chat was too short for feedback.");
  expect(screen.queryByText("The connection was lost.")).toBeNull();
  expect(log).toEqual(["hang up", "finish"]);
  expect(api.finishTalk).toHaveBeenCalledTimes(1);
});

test("a call that is lost ends in its feedback, which says so", async () => {
  await open();
  await says("Listening to you");
  act(() => {
    on.ended(true);
  });
  await seen("Chat was too short for feedback.");
  expect(screen.getByText("The connection was lost.")).toBeDefined();
  expect(log).toEqual(["hang up", "finish"]);
  click("New talk");
  await says("Listening to you");
  expect(api.startTalk).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("The connection was lost.")).toBeNull();
});

test("a lost call is said by the message that takes the focus, and once", async () => {
  let fail: () => void = () => undefined;
  vi.mocked(api.finishTalk).mockReturnValueOnce(
    new Promise((_, reject) => {
      fail = () => {
        reject(new ApiError("provider_unavailable"));
      };
    }),
  );
  await open();
  await says("Listening to you");
  act(() => {
    on.ended(true);
  });
  await vi.waitFor(() => {
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The connection was lost. Getting your feedback.",
    );
  });
  expect(screen.getByRole("alert")).toHaveFocus();
  expect(screen.getAllByText(/The connection was lost\./)).toHaveLength(1);
  act(fail);
  // The failure's message says it too: it may replace the first at once.
  await vi.waitFor(() => {
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The connection was lost. The feedback could not be made.",
    );
  });
  expect(screen.getAllByText(/The connection was lost\./)).toHaveLength(1);
  vi.mocked(api.finishTalk).mockReturnValueOnce(new Promise(() => {}));
  click("Try again");
  await vi.waitFor(() => {
    expect(screen.getByRole("alert")).toHaveTextContent(
      /^Getting your feedback\./,
    );
  });
  expect(screen.getByText("The connection was lost.")).toBeDefined();
});

test.each([
  ["ended and then reported lost", false, true, 0],
  ["lost and then reported ended", true, false, 1],
])("a call %s stays as it was", async (_, first, second, lines) => {
  await open();
  await says("Listening to you");
  act(() => {
    on.ended(first);
  });
  act(() => {
    on.ended(second);
  });
  await seen("Chat was too short for feedback.");
  expect(screen.queryAllByText("The connection was lost.")).toHaveLength(lines);
});

test("a start with no answer whose finish fails is left to be sent again", async () => {
  vi.mocked(api.startTalk).mockRejectedValue(
    new ApiError("provider_unavailable"),
  );
  vi.mocked(api.finishTalk).mockRejectedValueOnce(
    new ApiError("provider_unavailable"),
  );
  await open();
  await says("Talk To Me could not start.");
  // With the screen still shown: another tab finds the talk free.
  await vi.waitFor(async () => {
    await finishKept();
    expect(api.finishTalk).toHaveBeenCalledTimes(2);
  });
});

test("a call that ends while it connects stays ended", async () => {
  vi.mocked(startCall).mockImplementation((_, events) => {
    events.ended(false);
    return Promise.resolve(call);
  });
  const timers = vi.spyOn(window, "setTimeout");
  await open();
  await seen("Chat was too short for feedback.");
  await act(() => new Promise((done) => setTimeout(done)));
  // No time limit is left to run on a talk that is over.
  expect(timers.mock.calls.some(([, ms]) => ms === 300_000)).toBe(false);
  timers.mockRestore();
});

test("a finish that fails is sent again, whole, by Try again", async () => {
  vi.mocked(api.finishTalk).mockRejectedValueOnce(
    new ApiError("provider_unavailable"),
  );
  await open();
  await says("Listening to you");
  turn("user", "我很忙");
  click("End");
  await seen("The feedback could not be made. Your talk is still here.");
  // Kept on the device as long as it has no answer.
  expect(await openIds()).toHaveLength(1);
  click("Try again");
  await seen("Chat was too short for feedback.");
  const [first, second] = vi.mocked(api.finishTalk).mock.calls;
  expect(second).toEqual(first);
  expect(second?.[1].turns).toHaveLength(1);
  expect(await openIds()).toEqual([]);
});

test("New talk after the feedback starts another", async () => {
  await open();
  await says("Listening to you");
  click("End");
  await seen("Chat was too short for feedback.");
  click("New talk");
  await says("Listening to you");
  expect(api.startTalk).toHaveBeenCalledTimes(2);
});

test("the second click of a double click on End leaves nothing more", async () => {
  const router = await open();
  await says("Listening to you");
  fireEvent.click(screen.getByRole("button", { name: "End" }), { detail: 2 });
  expect(router.state.location.pathname).toBe("/talk/live");
});

test("without a tap, a reload or a typed address goes to /talk and books nothing", async () => {
  forgetTap();
  const router = await open();
  await settled();
  expect(router.state.location.pathname).toBe("/talk");
  expect(loadSdk).not.toHaveBeenCalled();
  expect(api.startTalk).not.toHaveBeenCalled();
});

test("left while the SDK loads, no start is sent", async () => {
  let loaded: () => void = () => undefined;
  vi.mocked(loadSdk).mockReturnValue(
    new Promise<never>((resolve) => {
      loaded = resolve as () => void;
    }),
  );
  await open();
  await vi.waitFor(() => {
    expect(loadSdk).toHaveBeenCalled();
  });
  click("End");
  await act(async () => {
    loaded();
    await Promise.resolve();
  });
  await settled();
  expect(api.startTalk).not.toHaveBeenCalled();
  expect(await openIds()).toEqual([]);
});

test("at the time booked, counted from the connection, the app hangs up", async () => {
  let connect: (value: typeof call) => void = () => undefined;
  vi.mocked(startCall).mockImplementation((_, events) => {
    on = events;
    return new Promise((resolve) => {
      connect = resolve;
    });
  });
  vi.mocked(api.startTalk).mockResolvedValue({ ...started, maxSeconds: 60 });
  const timers = vi.spyOn(window, "setTimeout");
  const limit = () => timers.mock.calls.find(([, ms]) => ms === 60_000)?.[0];
  await open();
  await vi.waitFor(() => {
    expect(startCall).toHaveBeenCalled();
  });
  await settled();
  expect(limit()).toBeUndefined();
  await act(async () => {
    connect(call);
    await Promise.resolve();
  });
  await says("Listening to you");
  expect(log).toEqual([]);
  act(() => {
    (limit() as () => void)();
  });
  timers.mockRestore();
  await seen("Chat was too short for feedback.");
  await vi.waitFor(() => {
    expect(log).toEqual(["hang up", "finish"]);
  });
  // What the SDK reports after that changes nothing.
  act(() => {
    on.ended(true);
  });
  expect(screen.getByText("Chat was too short for feedback.")).toBeDefined();
});

test("the second click of a double click on Try again starts nothing more", async () => {
  vi.mocked(api.startTalk).mockRejectedValue(
    new ApiError("provider_unavailable"),
  );
  await open();
  await says("Talk To Me could not start.");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }), {
    detail: 2,
  });
  await settled();
  await settled();
  expect(api.startTalk).toHaveBeenCalledTimes(1);
});

test("above the levels with content the talk is at the highest of them", async () => {
  await open("/talk/live", { hsk_level: 5, highest_unlocked_level: 5 });
  await says("Listening to you");
  expect(startSent()?.level).toBe(3);
});

test("the English help the learner kept goes with the start", async () => {
  await learner();
  await act(async () => {
    await (await currentLearner()).setTalkHelp("none");
  });
  show();
  await says("Listening to you");
  expect(startSent()?.englishHelp).toBe("none");
});

test("a topic that is not the level's is a free chat", async () => {
  await open("/talk/live?topic=housing");
  await says("Listening to you");
  expect(startSent()?.topicId).toBeNull();
  expect(screen.getByRole("heading")).toHaveTextContent("小雅 · HSK 2");
});

test("a topic's title has its Chinese", async () => {
  const [topic] = await topicsOf(2);
  await open(`/talk/live?topic=${topic?.id ?? ""}`);
  await says("Listening to you");
  await vi.waitFor(() => {
    expect(screen.getByRole("heading")).toHaveTextContent(
      `${topic?.title ?? ""} · ${topic?.hanzi ?? ""}`,
    );
  });
});

test("the microphone off is said also while 小雅 speaks", async () => {
  await open();
  await says("Listening to you");
  click("Mute");
  act(() => {
    on.speaking(true);
  });
  expect(screen.getByRole("status")).toHaveTextContent("Muted");
});

test("a correction changes 小雅's own turn, not the learner's same words", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "今天天气很好。");
  turn("user", "今天天气很好。");
  const [line] = screen.getAllByRole("listitem");
  act(() => {
    on.cut("今天天气很好。", "今天天气");
  });
  expect(lines()).toEqual(["小雅: 今天天气", "You: 今天天气很好。"]);
  // The same line, so the log does not say it as a new one.
  expect(screen.getAllByRole("listitem")[0]).toBe(line);
  act(() => {
    on.cut("今天天气", "");
  });
  expect(lines()).toEqual(["You: 今天天气很好。"]);
});

test("the talk's id is kept from before the start until its finish is answered", async () => {
  vi.mocked(api.startTalk).mockImplementation(async () => {
    log.push(`start with ${String((await openIds()).length)} kept`);
    return started;
  });
  await open();
  await says("Listening to you");
  expect(log).toEqual(["start with 1 kept"]);
  expect(await openIds()).toEqual([startSent()?.id]);
  click("End");
  await vi.waitFor(async () => {
    expect(await openIds()).toEqual([]);
  });
});

test.each(["conflict", "invalid"])(
  "a talk whose finish is refused (%s) is not kept",
  async (code) => {
    vi.mocked(api.finishTalk).mockRejectedValue(new ApiError(code as never));
    await open();
    await says("Listening to you");
    click("End");
    await vi.waitFor(async () => {
      expect(api.finishTalk).toHaveBeenCalled();
      expect(await openTalks()).toEqual([]);
    });
  },
);

test.each([
  [9, ["young"]],
  [11, []],
])(
  "a talk unknown to the server %i minutes after its start: kept %j",
  async (minutes, left) => {
    vi.mocked(api.finishTalk).mockRejectedValue(new ApiError("not_found"));
    await learner();
    await setTalk("young", {
      id: "young",
      at: Date.now() - minutes * 60_000,
      conversationId: null,
    });
    await finishKept();
    expect(await openIds()).toEqual(left);
  },
);

test("after a page load a kept talk is finished with its call and no words", async () => {
  await learner();
  await setTalk("old", { id: "old", at: 0, conversationId: "conv_9" });
  await finishKept();
  expect(api.finishTalk).toHaveBeenCalledWith("old", {
    conversationId: "conv_9",
    turns: [],
  });
});

test("the call's id is kept beside the talk's as soon as the call has one", async () => {
  await open();
  await says("Listening to you");
  await vi.waitFor(async () => {
    expect(await openTalks()).toEqual([
      {
        id: startSent()?.id,
        at: expect.any(Number) as number,
        conversationId: "conv_1",
      },
    ]);
  });
});

test("left while the call connects, its finish keeps the call's id", async () => {
  vi.mocked(api.finishTalk).mockRejectedValue(
    new ApiError("provider_unavailable"),
  );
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
  click("End");
  await act(async () => {
    connect(call);
    await Promise.resolve();
  });
  await vi.waitFor(async () => {
    expect((await openTalks())[0]?.conversationId).toBe("conv_1");
  });
});

test("a kept talk whose finish hangs holds the next talk 3 seconds at most", async () => {
  let answer: () => void = () => undefined;
  vi.mocked(api.finishTalk).mockReturnValueOnce(
    new Promise((resolve) => {
      answer = () => {
        resolve({ feedback: null, reason: "too_short" });
      };
    }),
  );
  await learner();
  await setTalk("slow", { id: "slow", at: 0, conversationId: null });
  const timers = vi.spyOn(window, "setTimeout");
  show();
  await vi.waitFor(() => {
    expect(api.finishTalk).toHaveBeenCalled();
  });
  expect(api.startTalk).not.toHaveBeenCalled();
  const waited = timers.mock.calls.find(([, ms]) => ms === 3000)?.[0];
  act(() => {
    (waited as () => void)();
  });
  timers.mockRestore();
  await says("Listening to you");
  // Its finish went on, and is answered in its own time.
  answer();
  await vi.waitFor(async () => {
    expect(await openIds()).not.toContain("slow");
  });
});

test("left while the talk's id is being kept, no start is sent", async () => {
  await learner();
  const store = await currentLearner();
  const real = store.setTalk;
  let stored: () => Promise<void> = () => Promise.resolve();
  const slow = vi.spyOn(store, "setTalk").mockImplementationOnce(
    (id, talk) =>
      new Promise((done) => {
        stored = () => {
          const written = real(id, talk);
          done(written);
          return written;
        };
      }),
  );
  show();
  await vi.waitFor(() => {
    expect(slow).toHaveBeenCalled();
  });
  click("End");
  await act(() => stored());
  // Written, and then taken out again.
  await vi.waitFor(async () => {
    expect(await openTalks()).toEqual([]);
  });
  await settled();
  expect(api.startTalk).not.toHaveBeenCalled();
});

test("leaving takes the time limit away with it", async () => {
  const set = vi.spyOn(window, "setTimeout");
  const clear = vi.spyOn(window, "clearTimeout");
  await open();
  await says("Listening to you");
  const at = set.mock.calls.findIndex(([, ms]) => ms === 300_000);
  click("End");
  await vi.waitFor(() => {
    expect(clear).toHaveBeenCalledWith(set.mock.results[at]?.value);
  });
  set.mockRestore();
  clear.mockRestore();
});

test("a finish with no answer is sent again before the next start", async () => {
  vi.mocked(api.finishTalk).mockRejectedValueOnce(
    new ApiError("provider_unavailable"),
  );
  await open();
  await says("Listening to you");
  turn("user", "好");
  act(() => {
    on.ended(true);
  });
  await vi.waitFor(() => {
    expect(api.finishTalk).toHaveBeenCalledTimes(1);
  });
  const first = startSent()?.id;
  expect(await openIds()).toEqual([first]);
  vi.mocked(api.startTalk).mockImplementation(() => {
    log.push("start");
    return Promise.resolve(started);
  });
  log = [];
  // Left, and another talk tapped.
  cleanup();
  tapTalk();
  show();
  await says("Listening to you");
  expect(log).toEqual(["finish", "start"]);
  // While the page lives it goes again whole.
  expect(vi.mocked(api.finishTalk).mock.calls[1]).toEqual(
    vi.mocked(api.finishTalk).mock.calls[0],
  );
  expect(vi.mocked(api.finishTalk).mock.calls[0]?.[1].turns).toHaveLength(1);
  expect(await openIds()).toEqual([
    vi.mocked(api.startTalk).mock.calls[1]?.[0].id,
  ]);
});

test("the talk under way is not finished by what sends the kept ones", async () => {
  await open();
  await says("Listening to you");
  await finishKept();
  expect(api.finishTalk).not.toHaveBeenCalled();
});

test("a talk under way elsewhere is not finished under it", async () => {
  await learner();
  await setTalk("other-tab", { id: "other-tab", at: 0, conversationId: null });
  const release = holdTalk("other-tab");
  show();
  await says("Listening to you");
  expect(api.finishTalk).not.toHaveBeenCalled();
  expect(await openIds()).toContain("other-tab");
  release();
});

const tip = (zh: string, pinyin = "liǎng wǎn mǐfàn") => {
  act(() => {
    on.tip({ zh, pinyin, note: `Why ${zh}.` });
  });
};

test("a tip stands closed under what the learner said, and is not sent", async () => {
  await open();
  await says("Listening to you");
  tip("早");
  expect(lines()).toEqual([]);
  turn("agent", "嗯，");
  turn("user", "你好");
  turn("user", "两个米饭");
  turn("agent", "好的，两碗米饭。");
  tip("两碗米饭");
  expect(lines()).toEqual([
    "小雅: 嗯，",
    "You: 你好",
    "You: 两个米饭",
    expect.stringContaining("Tip: 两碗米饭 (liǎng wǎn mǐfàn)") as string,
    "小雅: 好的，两碗米饭。",
  ]);
  const toggle = screen.getByRole("button", { name: /^Tip:/ });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByText("Why 两碗米饭.")).not.toBeVisible();
  fireEvent.click(toggle);
  expect(screen.getByText("Why 两碗米饭.")).toBeVisible();
  // A turn that goes above it leaves it open.
  act(() => {
    on.cut("嗯，", "");
  });
  expect(screen.getByRole("button", { name: /^Tip:/ })).toBe(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  // Another for the same words takes its place, closed.
  tip("两碗饭", "");
  expect(screen.getByRole("button", { name: /^Tip:/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  expect(lines()[2]).toContain("Tip: 两碗饭 Why");
  click("End");
  await settled();
  expect(finished()?.turns).toEqual([
    { speaker: "user", zh: "你好", asrLowConfidence: false },
    { speaker: "user", zh: "两个米饭", asrLowConfidence: false },
    { speaker: "agent", zh: "好的，两碗米饭。", asrLowConfidence: false },
  ]);
});

const answered = () =>
  vi
    .mocked(api.pinyinOf)
    .mockImplementation((_, text) => Promise.resolve({ pinyin: `读 ${text}` }));
const readings = () =>
  Array.from(
    document.querySelectorAll('li [lang="zh-Latn"]'),
    (line) => line.textContent,
  );
const toggle = () => screen.getByRole("button", { name: "Pinyin" });

test("each turn has its pinyin under it, asked once, and Latin alone is not asked", async () => {
  answered();
  await open();
  await says("Listening to you");
  expect(toggle()).toHaveAttribute("aria-pressed", "true");
  turn("agent", "你忙吗？");
  turn("user", "OK");
  turn("user", "你忙吗？");
  await vi.waitFor(() => {
    expect(readings()).toEqual(["读 你忙吗？", "读 你忙吗？"]);
  });
  expect(vi.mocked(api.pinyinOf).mock.calls).toEqual([
    [startSent()?.id, "你忙吗？"],
  ]);
});

test("without an answer the characters stand alone and the talk goes on", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "你忙吗？");
  await settled();
  turn("user", "我很忙");
  await settled();
  expect(lines()).toEqual(["小雅: 你忙吗？", "You: 我很忙"]);
});

test.each([
  ["the opener", "/talk/live", async () => openerOf(2)],
  [
    "a topic's first line",
    "/talk/live?topic=l2_route",
    async () =>
      (await topicsOf(2)).find(({ id }) => id === "l2_route")?.firstMessage,
  ],
])("%s has the content's pinyin, unasked", async (_, address, lineOf) => {
  const line = await lineOf();
  answered();
  await open(address);
  await says("Listening to you");
  turn("agent", line?.hanzi ?? "");
  await settled();
  expect(readings()).toEqual([line?.pinyin]);
  expect(api.pinyinOf).not.toHaveBeenCalled();
});

test("the opener with a sentence after it is read whole, not as the opener", async () => {
  const { hanzi } = await openerOf(2);
  answered();
  await open();
  await says("Listening to you");
  turn("agent", `${hanzi}(Hi!) 你呢？(You?)`);
  await vi.waitFor(() => {
    expect(readings()).toEqual([`读 ${hanzi}你呢？`]);
  });
});

test("what the learner says is shown and read as said, brackets and all", async () => {
  answered();
  await open();
  await says("Listening to you");
  turn("user", "好(sounds good)");
  await vi.waitFor(() => {
    expect(readings()).toEqual(["读 好(sounds good)"]);
  });
  expect(screen.getByText("好(sounds good)")).toBeDefined();
});

test("turned off it shows none, asks for none, and stays off", async () => {
  answered();
  await open();
  await says("Listening to you");
  fireEvent.click(toggle());
  expect(toggle()).toHaveAttribute("aria-pressed", "false");
  turn("agent", "你忙吗？");
  await settled();
  expect(readings()).toEqual([]);
  expect(api.pinyinOf).not.toHaveBeenCalled();
  cleanup();
  tapTalk();
  show();
  await says("Listening to you");
  expect(toggle()).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(toggle());
  turn("agent", "你忙吗？");
  await vi.waitFor(() => {
    expect(readings()).toEqual(["读 你忙吗？"]);
  });
});

test("turned off, the pinyin already shown goes", async () => {
  answered();
  await open();
  await says("Listening to you");
  turn("agent", "你忙吗？");
  await vi.waitFor(() => {
    expect(readings()).toEqual(["读 你忙吗？"]);
  });
  fireEvent.click(toggle());
  expect(readings()).toEqual([]);
});

test("a line with no answer is asked again when the talk goes on", async () => {
  answered();
  vi.mocked(api.pinyinOf).mockRejectedValueOnce(new ApiError("cap_reached"));
  await open();
  await says("Listening to you");
  turn("agent", "你忙吗？");
  await settled();
  expect(readings()).toEqual([]);
  turn("user", "OK");
  await vi.waitFor(() => {
    expect(readings()).toEqual(["读 你忙吗？"]);
  });
  turn("user", "OK");
  await settled();
  expect(api.pinyinOf).toHaveBeenCalledTimes(2);
});

test("at HSK 4 it starts on", async () => {
  await open("/talk/live", { hsk_level: 4, highest_unlocked_level: 4 });
  await says("Listening to you");
  expect(toggle()).toHaveAttribute("aria-pressed", "true");
});

test("pinyin moves the list only for one at its end; a new line always does", async () => {
  let answer: (value: { pinyin: string }) => void = () => undefined;
  vi.mocked(api.pinyinOf).mockImplementation(
    () =>
      new Promise((done) => {
        answer = done;
      }),
  );
  await open();
  await says("Listening to you");
  // jsdom lays nothing out: a list 200 high with 700 in it.
  let height = 700;
  const list = screen.getByRole("log");
  Object.defineProperties(list, {
    scrollHeight: { get: () => height },
    clientHeight: { value: 200 },
    scrollTop: { value: 0, writable: true },
  });
  const scrolledTo = (top: number) => {
    list.scrollTop = top;
    fireEvent.scroll(list);
  };
  turn("agent", "你忙吗？");
  expect(list.scrollTop).toBe(700);
  // The report of that scroll may come once the list has grown: no one moved.
  height = 1000;
  fireEvent.scroll(list);
  await act(async () => {
    answer({ pinyin: "nǐ máng ma?" });
    await Promise.resolve();
  });
  expect(list.scrollTop).toBe(1000);
  height = 700;
  turn("agent", "你好吗？");
  scrolledTo(0);
  await act(async () => {
    answer({ pinyin: "nǐ hǎo ma?" });
    await Promise.resolve();
  });
  expect(readings()).toEqual(["nǐ máng ma?", "nǐ hǎo ma?"]);
  expect(list.scrollTop).toBe(0);
  fireEvent.click(toggle());
  fireEvent.click(toggle());
  expect(list.scrollTop).toBe(0);
  turn("user", "我很忙");
  expect(list.scrollTop).toBe(700);
  scrolledTo(500);
  await act(async () => {
    list.scrollTop = 400;
    answer({ pinyin: "wǒ hěn máng" });
    await Promise.resolve();
  });
  expect(list.scrollTop).toBe(700);
});

test("above HSK 4 it starts off", async () => {
  await open("/talk/live", { hsk_level: 5, highest_unlocked_level: 5 });
  await says("Listening to you");
  expect(toggle()).toHaveAttribute("aria-pressed", "false");
});

test("the microphone is held from before the start until the call is up", async () => {
  let up: () => void = () => undefined;
  vi.mocked(startCall).mockImplementation((_, events) => {
    on = events;
    return new Promise((resolve) => {
      up = () => {
        resolve(call);
      };
    });
  });
  await open();
  await vi.waitFor(() => {
    expect(startCall).toHaveBeenCalled();
  });
  expect(getUserMedia).toHaveBeenCalledTimes(1);
  expect(track.stop).not.toHaveBeenCalled();
  up();
  await vi.waitFor(() => {
    expect(track.stop).toHaveBeenCalled();
  });
});

test.each([
  ["NotAllowedError", "Microphone access is off."],
  ["NotFoundError", "No microphone was found."],
  ["NotReadableError", "The microphone is busy."],
])(
  "with the microphone refused (%s) no time is booked, and the next tap asks again",
  async (name, said) => {
    getUserMedia.mockRejectedValueOnce(new DOMException("", name));
    await open();
    await says(said);
    expect(document.querySelector("[data-orb]")).toHaveAttribute(
      "data-orb",
      "sleeping",
    );
    expect(screen.getByText("No microphone audio is stored.")).toBeVisible();
    expect(api.startTalk).not.toHaveBeenCalled();
    expect(await openIds()).toEqual([]);
    click("Try again");
    await says("Listening to you");
    expect(api.startTalk).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("No microphone audio is stored.")).toBeNull();
  },
);

test.each([
  ["the start is refused", () => vi.mocked(api.startTalk)],
  ["the call fails", () => vi.mocked(startCall)],
])("where %s, the microphone is let go", async (_, failing) => {
  failing().mockRejectedValue(new Error("no"));
  await open();
  await says("Talk To Me could not start.");
  await vi.waitFor(() => {
    expect(track.stop).toHaveBeenCalled();
  });
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
});

test.each([
  ["NotFoundError", "No microphone was found."],
  ["NotAllowedError", "Microphone access is off."],
  ["NotReadableError", "The microphone is busy."],
  ["InvalidStateError", "Talk To Me could not start."],
])(
  "a call that fails with %s says what it comes to, and is finished",
  async (name, said) => {
    vi.mocked(startCall).mockRejectedValue(new DOMException("", name));
    await open();
    await says(said);
    await vi.waitFor(() => {
      expect(finished()).toEqual({ conversationId: null, turns: [] });
    });
  },
);

test("a browser that cannot record says so, and books nothing", async () => {
  microphone(undefined);
  await open();
  await says("This browser cannot record.");
  expect(api.startTalk).not.toHaveBeenCalled();
});

test.each([["while the browser asks"], ["while the start is on its way"]])(
  "left %s, the microphone is let go",
  async (when) => {
    let give: () => void = () => undefined;
    if (when === "while the browser asks")
      getUserMedia.mockImplementation(
        () =>
          new Promise((resolve) => {
            give = () => {
              resolve(stream);
            };
          }),
      );
    else
      vi.mocked(api.startTalk).mockImplementation(
        () => new Promise(() => undefined),
      );
    const router = await open();
    await vi.waitFor(() => {
      expect(
        when === "while the browser asks" ? getUserMedia : api.startTalk,
      ).toHaveBeenCalled();
    });
    click("End");
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe("/talk");
    });
    give();
    // Released once the start has given up, which writes to the device first.
    await vi.waitFor(() => {
      expect(track.stop).toHaveBeenCalled();
    });
    await settled();
    if (when === "while the browser asks")
      expect(api.startTalk).not.toHaveBeenCalled();
  },
);

const unavailable = () => new ApiError("provider_unavailable");
// A talk with a line of the learner's, ended by them.
async function endedTalk() {
  const router = await open();
  await says("Listening to you");
  turn("user", "好");
  click("End");
  await vi.waitFor(() => {
    expect(api.finishTalk).toHaveBeenCalledTimes(1);
  });
  return router;
}
const sends = () => vi.mocked(api.finishTalk).mock.calls;

test("while the finish is out, what sends the kept talks leaves it alone", async () => {
  vi.mocked(api.finishTalk).mockReturnValue(new Promise(() => {}));
  await endedTalk();
  await finishKept();
  expect(sends()).toHaveLength(1);
});

test("a talk whose finish failed stays its screen's, until that is left", async () => {
  vi.mocked(api.finishTalk).mockRejectedValueOnce(unavailable());
  await endedTalk();
  await seen("The feedback could not be made. Your talk is still here.");
  await finishKept();
  expect(sends()).toHaveLength(1);
  click("Back to Talk To Me");
  await vi.waitFor(async () => {
    await finishKept();
    expect(sends()).toHaveLength(2);
  });
  expect(sends()[1]).toEqual(sends()[0]);
});

test("left with the finish out, the talk is let go when that fails", async () => {
  let fail: () => void = () => undefined;
  vi.mocked(api.finishTalk).mockReturnValueOnce(
    new Promise((_, reject) => {
      fail = () => {
        reject(unavailable());
      };
    }),
  );
  await endedTalk();
  click("Back to Talk To Me");
  await settled();
  await finishKept();
  expect(sends()).toHaveLength(1);
  fail();
  await vi.waitFor(async () => {
    await finishKept();
    expect(sends()).toHaveLength(2);
  });
  expect(sends()[1]).toEqual(sends()[0]);
});

test.each([
  [
    "the tutor ends it",
    () => {
      on.ended(false);
    },
    0,
  ],
  [
    "the connection is lost",
    () => {
      on.ended(true);
    },
    0,
  ],
  ["its time is up", undefined, 60_000],
])(
  "where %s, a talk whose finish failed stays its screen's",
  async (_, end, limit) => {
    vi.mocked(api.startTalk).mockResolvedValue({ ...started, maxSeconds: 60 });
    vi.mocked(api.finishTalk).mockRejectedValueOnce(unavailable());
    const timers = vi.spyOn(window, "setTimeout");
    await open();
    await says("Listening to you");
    turn("user", "好");
    const timeUp = timers.mock.calls.find(([, ms]) => ms === limit)?.[0];
    act(end ?? (timeUp as () => void));
    timers.mockRestore();
    await vi.waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "The feedback could not be made. Your talk is still here.",
      );
    });
    await finishKept();
    expect(sends()).toHaveLength(1);
  },
);

test("left during Try again, the talk stays locked until that is answered", async () => {
  let fail: () => void = () => undefined;
  vi.mocked(api.finishTalk)
    .mockRejectedValueOnce(unavailable())
    .mockReturnValueOnce(
      new Promise((_, reject) => {
        fail = () => {
          reject(unavailable());
        };
      }),
    );
  await endedTalk();
  await seen("The feedback could not be made. Your talk is still here.");
  click("Try again");
  await vi.waitFor(() => {
    expect(sends()).toHaveLength(2);
  });
  click("Back to Talk To Me");
  await settled();
  await finishKept();
  expect(sends()).toHaveLength(2);
  fail();
  await vi.waitFor(async () => {
    await finishKept();
    expect(sends()).toHaveLength(3);
  });
});

test("left while the call hangs up, the talk stays locked for its finish", async () => {
  let hungUp: () => void = () => undefined;
  call.hangUp.mockImplementationOnce(
    () =>
      new Promise((done) => {
        hungUp = () => {
          done(undefined);
        };
      }),
  );
  await open();
  await says("Listening to you");
  turn("user", "好");
  click("End");
  await settled();
  click("Back to Talk To Me");
  await settled();
  await finishKept();
  expect(sends()).toHaveLength(0);
  hungUp();
  await vi.waitFor(() => {
    expect(sends()).toHaveLength(1);
  });
  expect(sends()[0]?.[1].turns).toHaveLength(1);
});

test("a finish refused for good offers a new talk and no second try", async () => {
  vi.mocked(api.finishTalk).mockRejectedValue(new ApiError("conflict"));
  await endedTalk();
  await seen("No feedback can be made for this talk.");
  expect(screen.queryByText(/still here/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(screen.getByRole("button", { name: "New talk" })).toBeDefined();
  expect(await openTalks()).toEqual([]);
});

test("back from signing in again, no talk starts without a tap", async () => {
  vi.spyOn(account, "countUnsaved").mockResolvedValue(1);
  vi.mocked(api.finishTalk).mockRejectedValue(new ApiError("not_signed_in"));
  const router = await endedTalk();
  await seen("Please sign in again. Your feedback was not made.");
  click("Sign in again");
  await vi.waitFor(() => {
    expect(router.state.location.pathname).toBe("/profile");
  });
  await act(() => router.navigate(-1));
  await settled();
  expect(router.state.location.pathname).toBe("/talk");
  expect(api.startTalk).toHaveBeenCalledTimes(1);
});

test("the second click of a double click on End does not end the talk", async () => {
  await open();
  await says("Listening to you");
  fireEvent.click(screen.getByRole("button", { name: "End" }), { detail: 2 });
  await settled();
  expect(api.finishTalk).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toHaveTextContent("Listening to you");
});

// Last: once told that a file is gone, the app stays so.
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

const found = {
  lastLineEn: "What are you doing today?",
  replies: [{ zh: "我看书。", pinyin: "Wǒ kàn shū.", english: "I read." }],
};
const gives = () => {
  act(() => {
    on.help(found);
  });
};
const drawer = () => screen.queryByRole("region", { name: "English help" });

test("I'm stuck asks once, and shows what 小雅 gives until the reply", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "你今天做什么？");
  expect(drawer()).toBeNull();
  click("I'm stuck");
  expect(call.askHelp).toHaveBeenCalledTimes(1);
  expect(drawer()).toHaveTextContent("Asking 小雅…");
  gives();
  expect(drawer()).toHaveTextContent(
    "小雅 just saidWhat are you doing today?You could say:我看书。Wǒ kàn shū.I read.",
  );
  const hide = screen.getByRole("button", { name: "Hide help" });
  expect(hide.getAttribute("aria-expanded")).toBe("true");
  expect(hide.getAttribute("aria-controls")).toBe(drawer()?.id);
  // Hidden and opened again, it is there without asking.
  click("Hide help");
  expect(drawer()).toBeNull();
  click("I'm stuck");
  expect(drawer()).toHaveTextContent("I read.");
  expect(call.askHelp).toHaveBeenCalledTimes(1);
  turn("agent", "别担心。");
  expect(drawer()).toHaveTextContent("I read.");
  turn("user", "我看书。");
  expect(drawer()).toBeNull();
  // What was offered went with it: the next line is asked for anew.
  click("I'm stuck");
  expect(call.askHelp).toHaveBeenCalledTimes(2);
  expect(drawer()).toHaveTextContent("Asking 小雅…");
});

test("one ask is out at a time, and a late answer is not shown", async () => {
  await open();
  await says("Listening to you");
  click("I'm stuck");
  click("Hide help");
  click("I'm stuck");
  expect(call.askHelp).toHaveBeenCalledTimes(1);
  turn("user", "我看书。");
  gives();
  click("I'm stuck");
  expect(drawer()).toHaveTextContent("Asking 小雅…");
  expect(call.askHelp).toHaveBeenCalledTimes(2);
});

test("the lines help was asked for go with the finish, each once", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "好".repeat(101));
  click("I'm stuck");
  click("Hide help");
  click("I'm stuck");
  click("Hide help");
  turn("user", "好");
  turn("agent", "你呢？");
  click("I'm stuck");
  click("End");
  await vi.waitFor(() => {
    expect(finished()?.signals).toEqual({
      usedHelp: ["好".repeat(100), "你呢？"],
    });
  });
});

test("no more than fifty lines of help go with the finish", async () => {
  await open();
  await says("Listening to you");
  for (let at = 0; at < 51; at++) {
    turn("agent", `第${String(at)}句`);
    click("I'm stuck");
    turn("user", "好");
  }
  click("End");
  await vi.waitFor(() => {
    expect(finished()?.signals?.usedHelp).toHaveLength(50);
  });
});

test("the second click of a double click leaves the help open", async () => {
  await open();
  await says("Listening to you");
  fireEvent.click(screen.getByRole("button", { name: "I'm stuck" }), {
    detail: 1,
  });
  fireEvent.click(screen.getByRole("button", { name: "Hide help" }), {
    detail: 2,
  });
  expect(drawer()).not.toBeNull();
});

test.each([
  ["none", false],
  ["stuck", true],
  ["guided", true],
] as const)(
  "with English help %s, I'm stuck is offered: %s",
  async (help, offered) => {
    await learner();
    await act(async () => {
      await (await currentLearner()).setTalkHelp(help);
    });
    show();
    await says("Listening to you");
    expect(screen.queryByRole("button", { name: "I'm stuck" }) !== null).toBe(
      offered,
    );
  },
);

test("help that comes at once is shown", async () => {
  await open();
  await says("Listening to you");
  call.askHelp.mockImplementationOnce(() => {
    gives();
    return true;
  });
  click("I'm stuck");
  expect(drawer()).toHaveTextContent("I read.");
});

test("a tip that goes takes the scroll it asked for with it", async () => {
  await open();
  await says("Listening to you");
  turn("user", "两个米饭");
  tip("两碗米饭");
  const cancel = vi.spyOn(window, "cancelAnimationFrame");
  const asked = vi.spyOn(window, "requestAnimationFrame");
  fireEvent.click(screen.getByRole("button", { name: /^Tip:/ }));
  const frame = asked.mock.results.at(-1)?.value as number;
  cleanup();
  expect(cancel).toHaveBeenCalledWith(frame);
  vi.restoreAllMocks();
});

const unanswered = () => screen.queryByText(/did not answer/);
const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

const above = () => screen.getByRole("heading").previousSibling?.textContent;

// A call that connects when the test says.
function heldCall() {
  let connect: () => void = () => undefined;
  vi.mocked(startCall).mockImplementationOnce((_, events) => {
    on = events;
    return new Promise((done) => {
      connect = () => {
        done(call);
      };
    });
  });
  return async () => {
    await act(async () => {
      connect();
      await Promise.resolve();
    });
    await says("Listening to you");
  };
}
const dialling = () =>
  vi.waitFor(() => {
    expect(startCall).toHaveBeenCalled();
  });

test("the header counts the talk's time from when the call connects", async () => {
  const connect = heldCall();
  // Before the screen: a count that began with it would be seen.
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  await open();
  await dialling();
  wait(5000);
  expect(above()).toBe("Xiǎoyǎ");
  await connect();
  expect(above()).toBe("Xiǎoyǎ · 0:00");
  wait(65_000);
  expect(above()).toBe("Xiǎoyǎ · 1:05");
});

test("about a topic, the time has the app's name before it", async () => {
  await open("/talk/live?topic=l2_route");
  await says("Listening to you");
  expect(above()).toBe("Talk To Me · 0:00");
});

const ends = () => screen.queryByText("· ends soon", { exact: false });

test("in its last 30 s a talk says that it ends soon", async () => {
  const connect = heldCall();
  await open();
  await dialling();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  await connect();
  // 小雅 talks all through: a silent learner would have ended it long before.
  speaks(true);
  // Waiting for the call to connect has already taken a moment of these.
  wait(269_000);
  expect(ends()).toBeNull();
  wait(1000);
  expect(ends()).not.toBeNull();
  speaks(false);
  // Apart from who speaks, so that it is read once.
  expect(screen.getByRole("status")).toHaveTextContent(/^Listening to you$/u);
  expect(ends()?.getAttribute("aria-live")).toBe("polite");
});

// docs/talk-to-me.md §8, "The learner says nothing".
const warned = () => screen.queryByText(/Ends in 30 seconds/u);
const hears = (heard: boolean) => {
  act(() => {
    on.voice(heard);
  });
};
const linked = (link: "here" | "away") => {
  act(() => {
    on.link(link);
  });
};

// A talk that connected on the fake clock, so that its silence counts on it.
async function silentTalk(maxSeconds = 300) {
  vi.mocked(api.startTalk).mockResolvedValue({ ...started, maxSeconds });
  const connect = heldCall();
  await open();
  await dialling();
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  await connect();
}
// The feedback stands in the talk's place.
const over = () => screen.queryByRole("button", { name: "End" }) === null;

test("a learner silent for 90 s is warned, and at 2 minutes the talk ends as any does", async () => {
  await silentTalk();
  wait(89_000);
  expect(warned()).toBeNull();
  wait(1000);
  // In place of who speaks, and read out as that is.
  expect(screen.getByRole("status")).toHaveTextContent(
    /^Still there\? Ends in 30 seconds$/u,
  );
  wait(29_000);
  expect(over()).toBe(false);
  wait(1000);
  vi.useRealTimers();
  await seen("Chat was too short for feedback.");
  expect(finished()?.conversationId).toBe("conv_1");
  expect(screen.queryByText("The connection was lost.")).toBeNull();
});

test("the learner's words take the warning away and start the 2 minutes again", async () => {
  await silentTalk();
  wait(100_000);
  turn("user", "我很忙");
  expect(warned()).toBeNull();
  wait(89_000);
  expect(warned()).toBeNull();
  wait(1000);
  expect(warned()).not.toBeNull();
  wait(29_000);
  expect(over()).toBe(false);
  vi.useRealTimers();
});

test("muted, a learner says nothing: the talk ends all the same", async () => {
  await silentTalk();
  click("Mute");
  wait(90_000);
  expect(screen.getByRole("status")).toHaveTextContent(
    /^You are muted\. Ends in 30 seconds$/u,
  );
  wait(30_000);
  expect(over()).toBe(true);
  vi.useRealTimers();
});

test("the time 小雅 speaks is not the learner's silence, and her words do not start it again", async () => {
  await silentTalk();
  wait(60_000);
  speaks(true);
  turn("agent", "你好！");
  wait(100_000);
  expect(warned()).toBeNull();
  speaks(false);
  wait(29_000);
  expect(warned()).toBeNull();
  wait(1000);
  expect(warned()).not.toBeNull();
  wait(29_000);
  expect(over()).toBe(false);
  wait(1000);
  expect(over()).toBe(true);
  vi.useRealTimers();
});

// Before the turn is written: it arrives when the learner stops.
test("while the learner's voice is heard the count stands, and then starts again", async () => {
  await silentTalk(600);
  wait(100_000);
  hears(true);
  expect(warned()).toBeNull();
  // Longer than the whole count: held, not started again.
  wait(130_000);
  expect(over()).toBe(false);
  hears(false);
  wait(89_000);
  // The room tells who speaks again and again, the learner's part unchanged.
  hears(false);
  expect(warned()).toBeNull();
  wait(1000);
  expect(warned()).not.toBeNull();
  vi.useRealTimers();
});

test("with the link away there is no warning, and the count stands", async () => {
  await silentTalk();
  wait(100_000);
  linked("away");
  expect(warned()).toBeNull();
  wait(60_000);
  expect(over()).toBe(false);
  linked("here");
  wait(0);
  expect(warned()).not.toBeNull();
  wait(29_000);
  expect(over()).toBe(false);
  wait(1000);
  expect(over()).toBe(true);
  vi.useRealTimers();
});

test("小雅 speaking before the call has connected holds the count", async () => {
  let connected: () => void = () => undefined;
  vi.mocked(startCall).mockImplementationOnce((_, events) => {
    on = events;
    return new Promise((done) => {
      connected = () => {
        done(call);
      };
    });
  });
  await open();
  await dialling();
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  speaks(true);
  await act(async () => {
    connected();
    await Promise.resolve();
  });
  await says("小雅 is speaking");
  wait(130_000);
  expect(over()).toBe(false);
  vi.useRealTimers();
});

test.each(["I'm stuck", "a starter"])(
  "a tap on %s shows the learner is there",
  async (what) => {
    call.askStarter.mockReturnValue(false);
    await silentTalk();
    turn("agent", "你好！");
    wait(100_000);
    if (what === "a starter") tapStarter();
    else click("I'm stuck");
    expect(warned()).toBeNull();
    wait(89_000);
    expect(warned()).toBeNull();
    wait(1000);
    expect(warned()).not.toBeNull();
    vi.useRealTimers();
  },
);

// Last words at 155 s: silent until 275 s, and the time booked runs to 300 s.
test("where both ends are near, the one that comes first is said", async () => {
  await silentTalk();
  wait(80_000);
  turn("user", "你好");
  wait(75_000);
  turn("user", "我很忙");
  wait(115_000);
  expect(warned()).not.toBeNull();
  expect(ends()).toBeNull();
  wait(4000);
  expect(over()).toBe(false);
  wait(1000);
  expect(over()).toBe(true);
  vi.useRealTimers();
});

test("with the link away in the last 30 s it says that it ends soon", async () => {
  await silentTalk();
  wait(80_000);
  turn("user", "你好");
  wait(75_000);
  turn("user", "我很忙");
  wait(115_000);
  // The warning is not there to stand for it.
  linked("away");
  expect(ends()).not.toBeNull();
  vi.useRealTimers();
});

test.each(["小雅 speaks", "the link is away"])(
  "held while %s during the warning, 30 s are left again",
  async (what) => {
    await silentTalk();
    const hold = (held: boolean) => {
      if (what === "小雅 speaks") speaks(held);
      else linked(held ? "away" : "here");
    };
    // 10 s of the 30 are left.
    wait(110_000);
    hold(true);
    wait(15_000);
    hold(false);
    wait(29_000);
    expect(warned()).not.toBeNull();
    expect(over()).toBe(false);
    wait(1000);
    expect(over()).toBe(true);
    vi.useRealTimers();
  },
);

test("a voice heard as the link goes away does not hold the count after it", async () => {
  await silentTalk();
  hears(true);
  // No word that it stopped, as after a full reconnect.
  linked("away");
  wait(10_000);
  linked("here");
  wait(119_000);
  expect(over()).toBe(false);
  wait(1000);
  expect(over()).toBe(true);
  vi.useRealTimers();
});

// 小雅 holds the count past the time booked: that end is the first now.
test("a count held until the time booked is first gives way to it", async () => {
  await silentTalk();
  wait(80_000);
  turn("user", "你好");
  wait(75_000);
  turn("user", "我很忙");
  wait(100_000);
  speaks(true);
  expect(screen.getByRole("status")).toHaveTextContent(/^小雅 is speaking$/u);
  // Silent for 100 s now, and the last 20 would end at 305 s.
  wait(30_000);
  speaks(false);
  wait(0);
  expect(warned()).toBeNull();
  expect(ends()).not.toBeNull();
  vi.useRealTimers();
});

test("in the talk's last 30 s it says only that it ends soon", async () => {
  await silentTalk(110);
  wait(79_000);
  expect(ends()).toBeNull();
  wait(1000);
  expect(ends()).not.toBeNull();
  wait(10_000);
  expect(warned()).toBeNull();
  expect(ends()).not.toBeNull();
  vi.useRealTimers();
});

test("left, a talk counts no silence", async () => {
  await silentTalk();
  const timers = vi.getTimerCount();
  click("Back to Talk To Me");
  // The warning's, the end's, and the two of the time booked.
  expect(vi.getTimerCount()).toBeLessThanOrEqual(timers - 4);
  vi.useRealTimers();
});

test("while the browser asks for the microphone the screen says to allow it", async () => {
  let allow: () => void = () => undefined;
  getUserMedia.mockImplementationOnce(
    () =>
      new Promise((done) => {
        allow = () => {
          done(stream);
        };
      }),
  );
  vi.mocked(api.startTalk).mockImplementationOnce(
    () => new Promise(() => undefined),
  );
  await open();
  await says("Allow the microphone to start");
  expect(screen.getByRole("button", { name: "Mute" })).toBeDisabled();
  await act(async () => {
    allow();
    await Promise.resolve();
  });
  await says("Connecting…");
});

test("a server that fails is not blamed on the microphone, and no talk shows no pinyin button or time", async () => {
  vi.mocked(api.startTalk).mockRejectedValueOnce(
    new ApiError("provider_unavailable"),
  );
  await open();
  await says(
    "Talk To Me could not start. Check your connection, then try again.",
  );
  expect(screen.queryByRole("button", { name: "Pinyin" })).toBeNull();
  expect(above()).toBe("Xiǎoyǎ");
});

test("with the day used up it says when the server opens it again", async () => {
  // Not midnight UTC: the device's clock would not say it.
  const resetsAt = "2030-01-01T05:37:00Z";
  vi.mocked(api.startTalk).mockRejectedValueOnce(
    new ApiError("cap_reached", resetsAt),
  );
  await open();
  await says(
    `No more talks can be started today. It opens again tomorrow at ${clockTime(resetsAt)}.`,
  );
});

test("with the microphone given already, the screen never says to allow it", async () => {
  let answer: () => void = () => undefined;
  getUserMedia.mockImplementationOnce(
    () =>
      new Promise((done) => {
        answer = () => {
          done(stream);
        };
      }),
  );
  vi.mocked(api.startTalk).mockImplementationOnce(
    () => new Promise(() => undefined),
  );
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  await open();
  await vi.waitFor(() => {
    expect(getUserMedia).toHaveBeenCalled();
  });
  expect(screen.getByRole("status")).toHaveTextContent("Connecting…");
  await act(async () => {
    answer();
    await Promise.resolve();
  });
  wait(5000);
  expect(screen.getByRole("status")).toHaveTextContent("Connecting…");
  vi.useRealTimers();
});

test("a talk over before its last 30 s leaves no clock for them", async () => {
  const set = vi.spyOn(window, "setTimeout");
  const cleared = vi.spyOn(window, "clearTimeout");
  await open();
  await says("Listening to you");
  const at = set.mock.calls.findIndex(([, ms]) => ms === 270_000);
  const warning: unknown = set.mock.results[at]?.value;
  expect(warning).toBeDefined();
  click("End");
  expect(cleared).toHaveBeenCalledWith(warning);
  set.mockRestore();
  cleared.mockRestore();
});

test.each([
  [
    "Try again",
    () =>
      getUserMedia.mockRejectedValueOnce(
        new DOMException("", "NotAllowedError"),
      ),
  ],
  ["New talk", () => undefined],
])(
  "%s with no network starts nothing, and keeps the focus once it is back",
  async (name, refuse) => {
    refuse();
    await open();
    if (name === "New talk") {
      await says("Listening to you");
      act(() => {
        on.ended(true);
      });
    }
    const button = await screen.findByRole("button", { name });
    const asked = getUserMedia.mock.calls.length;
    const off = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    fireEvent.click(button);
    await settled();
    const said = screen.getByText("Voice chat needs an internet connection.");
    expect(document.activeElement).toBe(said);
    expect(getUserMedia).toHaveBeenCalledTimes(asked);
    off.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(said.isConnected).toBe(false);
    expect(document.activeElement).toBe(button);
    off.mockRestore();
  },
);

test("the network back leaves the focus where the learner has put it", async () => {
  getUserMedia.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
  await open();
  const again = await screen.findByRole("button", { name: "Try again" });
  const off = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  fireEvent.click(again);
  await settled();
  const done = screen.getByRole("button", { name: "Done" });
  done.focus();
  off.mockReturnValue(true);
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  expect(document.activeElement).toBe(done);
  off.mockRestore();
});

test("after 15 s with no answer it says so, and can be asked again", async () => {
  await open();
  await says("Listening to you");
  vi.useFakeTimers();
  click("I'm stuck");
  wait(14_999);
  expect(unanswered()).toBeNull();
  wait(1);
  expect(unanswered()).not.toBeNull();
  expect(drawer()).toBeNull();
  // One that comes now is for an ask given up.
  gives();
  click("I'm stuck");
  expect(unanswered()).toBeNull();
  expect(drawer()).toHaveTextContent("Asking 小雅…");
  expect(call.askHelp).toHaveBeenCalledTimes(2);
  // Answered, the clock is gone.
  gives();
  wait(20_000);
  expect(unanswered()).toBeNull();
  expect(drawer()).toHaveTextContent("I read.");
  vi.useRealTimers();
});

test("an ask that could not be sent is said, and its line is not practised", async () => {
  call.askHelp.mockReturnValue(false);
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  click("I'm stuck");
  expect(unanswered()).not.toBeNull();
  click("End");
  await vi.waitFor(() => {
    expect(finished()?.signals).toBeUndefined();
  });
});

test("asked before 小雅 has spoken, no empty line is practised", async () => {
  await open();
  await says("Listening to you");
  click("I'm stuck");
  click("End");
  await vi.waitFor(() => {
    expect(finished()?.signals).toBeUndefined();
  });
});

test("I'm stuck waits for the call", async () => {
  vi.mocked(startCall).mockReturnValue(new Promise(() => undefined));
  await open();
  await says("Connecting…");
  expect(screen.getByRole("button", { name: "I'm stuck" })).toBeDisabled();
});

test("at the 200th turn the learner's reply still closes the drawer", async () => {
  await open();
  await says("Listening to you");
  for (let at = 0; at < 200; at++) turn("agent", "好");
  click("I'm stuck");
  turn("user", "好");
  expect(drawer()).toBeNull();
});

// A list 200 high with 700 in it: jsdom lays nothing out.
function laidOut() {
  const list = screen.getByRole("log");
  Object.defineProperties(list, {
    scrollHeight: { value: 700 },
    clientHeight: { value: 200 },
    scrollTop: { value: 0, writable: true },
  });
  return (top: number) => {
    list.scrollTop = top;
    fireEvent.scroll(list);
    return list;
  };
}

test("the drawer, a tip and a correction move the list only for one at its end", async () => {
  await open();
  await says("Listening to you");
  const scrolledTo = laidOut();
  turn("agent", "嗯，好的。");
  turn("user", "两个米饭");
  const list = scrolledTo(0);
  click("I'm stuck");
  expect(list.scrollTop).toBe(0);
  tip("两碗米饭");
  expect(list.scrollTop).toBe(0);
  act(() => {
    on.cut("嗯，好的。", "嗯，");
  });
  expect(list.scrollTop).toBe(0);
  // Back at the end, it is followed again.
  scrolledTo(500);
  list.scrollTop = 400;
  click("Hide help");
  expect(list.scrollTop).toBe(700);
});

test("the pinyin toggle keeps a learner at the end there", async () => {
  await open();
  await says("Listening to you");
  const scrolledTo = laidOut();
  turn("agent", "嗯，好的。");
  const list = scrolledTo(500);
  // Lines with pinyin more or less change how far the end is.
  list.scrollTop = 400;
  fireEvent.click(toggle());
  expect(list.scrollTop).toBe(700);
});

const askedFor = () =>
  vi.mocked(api.pinyinOf).mock.calls.map(([, text]) => text);
const refused = (code: "cap_reached" | "conflict" | "not_found") => {
  vi.mocked(api.pinyinOf).mockImplementation(() =>
    Promise.reject(new ApiError(code)),
  );
};

test("a line is asked for three times at most", async () => {
  refused("cap_reached");
  await open();
  await says("Listening to you");
  turn("agent", "好");
  for (let at = 0; at < 5; at++) {
    await settled();
    turn("user", "OK");
  }
  await settled();
  expect(askedFor()).toEqual(["好", "好", "好"]);
});

test.each(["conflict", "not_found"] as const)(
  "after %s a line is not asked for again",
  async (code) => {
    refused(code);
    await open();
    await says("Listening to you");
    turn("agent", "好");
    await settled();
    turn("user", "OK");
    await settled();
    expect(askedFor()).toEqual(["好"]);
  },
);

test("the newest lines are asked first, and three again at a time", async () => {
  refused("cap_reached");
  await open();
  await says("Listening to you");
  fireEvent.click(toggle());
  for (const zh of ["一", "二", "三", "四", "五"]) turn("agent", zh);
  fireEvent.click(toggle());
  await settled();
  expect(askedFor()).toEqual(["五", "四", "三", "二", "一"]);
  vi.mocked(api.pinyinOf).mockClear();
  turn("user", "六");
  await settled();
  expect(askedFor()).toEqual(["六", "五", "四", "三"]);
});

const starter = () => screen.queryByRole("button", { name: /^Talk about:/ });
const speaks = (speaking: boolean) => {
  act(() => {
    on.speaking(speaking);
  });
};
test("a starter types itself out, stands, and gives way to the next", async () => {
  const [first, second] = await startersOf(2);
  await open();
  await says("Listening to you");
  vi.useFakeTimers();
  expect(starter()).toBeNull();
  turn("agent", "你好！");
  const letters = Array.from(first?.hanzi ?? "");
  expect(starter()).toHaveTextContent(new RegExp(`^${letters[0] ?? ""}$`, "u"));
  expect(starter()?.getAttribute("aria-label")).toBe(
    `Talk about: ${first?.english ?? ""} — ${first?.hanzi ?? ""} (${first?.pinyin ?? ""})`,
  );
  for (let at = 1; at < letters.length; at++) wait(75);
  const whole = `${first?.hanzi ?? ""}${first?.pinyin ?? ""}${first?.english ?? ""}`;
  expect(starter()?.textContent).toBe(whole);
  wait(2999);
  expect(starter()?.textContent).toBe(whole);
  wait(1);
  expect(starter()?.getAttribute("aria-label")).toContain(second?.hanzi);
  // It starts from its own first letter, whatever the last one reached.
  expect(starter()?.textContent).toBe(Array.from(second?.hanzi ?? "")[0]);
  fireEvent.click(toggle());
  Array.from(second?.hanzi ?? "").forEach(() => {
    wait(75);
  });
  expect(starter()?.textContent).toBe(
    `${second?.hanzi ?? ""}${second?.english ?? ""}`,
  );
  vi.useRealTimers();
});

test("with less motion a starter stands whole, 3.5 s", async () => {
  const [first, second] = await startersOf(2);
  const still = vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: query.includes("reduced-motion"),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
  await open();
  await says("Listening to you");
  vi.useFakeTimers();
  turn("agent", "你好！");
  expect(starter()).toHaveTextContent(first?.hanzi ?? "");
  wait(3499);
  expect(starter()).toHaveTextContent(first?.hanzi ?? "");
  wait(1);
  expect(starter()).toHaveTextContent(second?.hanzi ?? "");
  vi.useRealTimers();
  still.mockRestore();
});

// docs/talk-to-me.md §5, Conversation starters in the app.
test("starters show only while 小雅 waits for the learner's first words", async () => {
  await open();
  await says("Listening to you");
  vi.useFakeTimers();
  turn("agent", "你好！");
  expect(starter()).not.toBeNull();
  speaks(true);
  expect(starter()).toBeNull();
  speaks(false);
  click("Mute");
  expect(starter()).toBeNull();
  click("Unmute");
  expect(starter()).not.toBeNull();
  turn("user", "你好");
  expect(starter()).toBeNull();
  // No silence brings one back.
  turn("agent", "你呢？");
  wait(60_000);
  expect(starter()).toBeNull();
  vi.useRealTimers();
});

const tapStarter = () => {
  fireEvent.click(starter() as HTMLElement);
};

test("a tapped starter is asked of 小雅 once, and no other comes", async () => {
  const [first] = await startersOf(2);
  await open();
  await says("Listening to you");
  vi.useFakeTimers();
  turn("agent", "你好！");
  tapStarter();
  expect(call.askStarter.mock.calls).toEqual([[first?.hanzi]]);
  expect(starter()).toBeNull();
  // The focus stays in the talk, so a held key presses nothing more.
  expect(document.activeElement).toBe(screen.getByRole("log"));
  expect(lines()).toEqual(["小雅: 你好！"]);
  // Not at the line that answers it, nor after a silence.
  turn("agent", "说说你的家人。");
  wait(60_000);
  expect(starter()).toBeNull();
  vi.useRealTimers();
});

test("a tap gives up the help asked for, and drops what was said of it", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  vi.useFakeTimers();
  click("I'm stuck");
  click("Hide help");
  tapStarter();
  // No word of the ask given up, and a late answer is for nothing.
  wait(15_000);
  expect(unanswered()).toBeNull();
  gives();
  click("I'm stuck");
  expect(call.askHelp).toHaveBeenCalledTimes(2);
  expect(drawer()).toHaveTextContent("Asking 小雅…");
  vi.useRealTimers();
});

test("a tap drops the word of help that never came", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  vi.useFakeTimers();
  click("I'm stuck");
  wait(15_000);
  expect(unanswered()).not.toBeNull();
  tapStarter();
  expect(unanswered()).toBeNull();
  vi.useRealTimers();
});

test("help already given is for the line she has left", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  click("I'm stuck");
  gives();
  click("Hide help");
  tapStarter();
  click("I'm stuck");
  expect(call.askHelp).toHaveBeenCalledTimes(2);
  expect(drawer()).toHaveTextContent("Asking 小雅…");
});

test("a tap with the room not open says so, and clears nothing", async () => {
  call.askStarter.mockReturnValue(false);
  const [first] = await startersOf(2);
  const whole = `${first?.hanzi ?? ""}${first?.pinyin ?? ""}${first?.english ?? ""}`;
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  click("I'm stuck");
  gives();
  click("Hide help");
  vi.useFakeTimers();
  // Tapped part way through its typing.
  tapStarter();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "The question did not reach 小雅. Tap it to try again.",
  );
  // It stays, whole, past its turn.
  wait(40_000);
  expect(starter()?.textContent).toBe(whole);
  // The message goes with the starter, and comes back with it.
  speaks(true);
  expect(screen.queryByRole("alert")).toBeNull();
  speaks(false);
  expect(screen.getByRole("alert")).toBeDefined();
  wait(40_000);
  expect(starter()?.textContent).toBe(whole);
  vi.useRealTimers();
  click("I'm stuck");
  expect(drawer()).toHaveTextContent("I read.");
  expect(call.askHelp).toHaveBeenCalledTimes(1);
  // Gone with the next line.
  turn("agent", "你呢？");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("no starter shows before the call has connected", async () => {
  vi.mocked(startCall).mockImplementationOnce((_, events) => {
    on = events;
    return new Promise(() => undefined);
  });
  await open();
  await vi.waitFor(() => {
    expect(startCall).toHaveBeenCalled();
  });
  turn("agent", "你好！");
  expect(starter()).toBeNull();
});

test("after the last starter comes the first again", async () => {
  const all = await startersOf(2);
  const still = vi.spyOn(window, "matchMedia").mockImplementation(
    () =>
      ({
        matches: true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
  await open();
  await says("Listening to you");
  vi.useFakeTimers();
  turn("agent", "你好！");
  for (let n = 1; n < all.length; n++) wait(3500);
  const label = () => starter()?.getAttribute("aria-label");
  expect(label()).toContain(all.at(-1)?.hanzi);
  wait(3500);
  expect(label()).toContain(all[0]?.hanzi);
  // Its words are for the eye: the button's name says them whole.
  expect(starter()?.firstElementChild?.getAttribute("aria-hidden")).toBe(
    "true",
  );
  // The place holds every one of them, unseen, and so keeps one height.
  const unseen = starter()?.parentElement?.querySelectorAll(
    ":scope > [aria-hidden]",
  );
  expect(unseen).toHaveLength(all.length);
  vi.useRealTimers();
  still.mockRestore();
});

test("a starter stands whole as soon as less motion is asked for", async () => {
  const [first] = await startersOf(2);
  let changed: () => void = () => undefined;
  const query = {
    matches: false,
    addEventListener: (_: string, heard: () => void) => {
      changed = heard;
    },
    removeEventListener: () => undefined,
  };
  const still = vi
    .spyOn(window, "matchMedia")
    .mockImplementation(() => query as unknown as MediaQueryList);
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  expect(starter()).not.toHaveTextContent(first?.hanzi ?? "");
  act(() => {
    query.matches = true;
    changed();
  });
  expect(starter()).toHaveTextContent(first?.hanzi ?? "");
  still.mockRestore();
});

test("a starter that comes keeps a learner at the end there", async () => {
  await open();
  await says("Listening to you");
  const scrolledTo = laidOut();
  speaks(true);
  turn("agent", "你好！");
  const list = scrolledTo(500);
  list.scrollTop = 400;
  speaks(false);
  expect(list.scrollTop).toBe(700);
});

test.each(["a tap not sent", "the last 30 s", "the silence warning"])(
  "%s takes room, and a learner at the end stays there",
  async (what) => {
    call.askStarter.mockReturnValue(false);
    const connect = heldCall();
    await open();
    await dialling();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await connect();
    const scrolledTo = laidOut();
    // 小雅 talks all through: a silent learner would end it before its time.
    if (what === "the last 30 s") speaks(true);
    turn("agent", "你好！");
    const list = scrolledTo(500);
    // At the end, as the list stood before the line took its room.
    list.scrollTop = 500;
    fireEvent.scroll(list);
    list.scrollTop = 400;
    if (what === "a tap not sent") tapStarter();
    else wait(what === "the last 30 s" ? 270_000 : 90_000);
    expect(list.scrollTop).toBe(700);
    vi.useRealTimers();
  },
);

test("a talk about a topic has no starters", async () => {
  await open("/talk/live?topic=l2_route");
  await says("Listening to you");
  turn("agent", "你好！");
  expect(starter()).toBeNull();
});

test("starters stand aside for the help drawer", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  click("I'm stuck");
  expect(starter()).toBeNull();
  click("Hide help");
  expect(starter()).not.toBeNull();
});

test("where no talk can be had, it says so, with no Try again", async () => {
  vi.mocked(api.startTalk).mockRejectedValue(new ApiError("not_available"));
  await open();
  await says("Talk To Me is not available now.");
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  click("Done");
  expect(api.finishTalk).not.toHaveBeenCalled();
});

test("a talk whose feedback is not to be had now is kept", async () => {
  vi.mocked(api.finishTalk).mockRejectedValue(new ApiError("not_available"));
  await open();
  await says("Listening to you");
  turn("user", "我很忙");
  click("End");
  await seen("The feedback could not be made. It is not available now.");
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(await openIds()).toHaveLength(1);
});

test("with a cap that has no time, it promises none", async () => {
  vi.mocked(api.startTalk).mockRejectedValueOnce(new ApiError("cap_reached"));
  await open();
  await says("No talk can be started just now. Try again later.");
  expect(document.body.textContent).not.toContain("today");
});

// docs/talk-to-me.md §8, "Connection lost".
test("a cut connection is said over who speaks, and ends the talk as lost", async () => {
  await open();
  await says("Listening to you");
  click("Mute");
  act(() => {
    on.link("away");
  });
  await says("Reconnecting…");
  act(() => {
    on.link("lost");
  });
  await says("The connection is lost");
  act(() => {
    on.link("here");
  });
  await says("Muted");
  act(() => {
    on.ended(true);
  });
  await seen("The connection was lost.");
});

test.each(["away", "lost"] as const)(
  "with the link %s no starter is shown and I'm stuck is not available",
  async (link) => {
    await open();
    await says("Listening to you");
    turn("agent", "你好！");
    // The stylesheet hides what has this class, which jsdom does not apply.
    const hidden = () => starter()?.closest('[class*="away"]');
    expect(hidden()).toBeNull();
    act(() => {
      on.link(link);
    });
    // Out of sight and of reach, and still holding its room.
    expect(hidden()).not.toBeNull();
    const stuck = screen.getByRole("button", { name: "I'm stuck" });
    expect(stuck).toHaveAttribute("aria-disabled", "true");
    click("I'm stuck");
    expect(call.askHelp).not.toHaveBeenCalled();
    act(() => {
      on.link("here");
    });
    expect(hidden()).toBeNull();
    expect(stuck).not.toHaveAttribute("aria-disabled");
    click("I'm stuck");
    expect(call.askHelp).toHaveBeenCalledTimes(1);
  },
);

test("a focused starter gives the focus to the conversation", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  starter()?.focus();
  expect(document.activeElement).toBe(starter());
  act(() => {
    on.link("away");
  });
  expect(document.activeElement).toBe(screen.getAllByRole("log")[0]);
});

test("while the link is away no line asks to tap a starter again", async () => {
  call.askStarter.mockReturnValue(false);
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  tapStarter();
  const line = screen.getByRole("alert");
  expect(line.className).not.toContain("away");
  act(() => {
    on.link("away");
  });
  expect(line).toHaveTextContent("did not reach 小雅");
  expect(line.className).toContain("away");
});

test("while the link is away no line asks to tap I'm stuck again", async () => {
  await open();
  await says("Listening to you");
  turn("agent", "你好！");
  vi.useFakeTimers();
  click("I'm stuck");
  wait(15_000);
  expect(unanswered()?.className).not.toContain("away");
  act(() => {
    on.link("away");
  });
  expect(unanswered()?.className).toContain("away");
  vi.useRealTimers();
});

test("an open drawer can be hidden while the link is away", async () => {
  await open();
  await says("Listening to you");
  click("I'm stuck");
  act(() => {
    on.link("away");
  });
  const hide = screen.getByRole("button", { name: "Hide help" });
  expect(hide).not.toHaveAttribute("aria-disabled");
  click("Hide help");
  expect(drawer()).toBeNull();
});

// docs/talk-to-me.md §7.2.
test("her English stands under the pinyin, and is not sent for it", async () => {
  await open();
  await says("Listening to you");
  const opener = await openerOf(2);
  turn("agent", `${opener.hanzi}(Hi!)`);
  await seen(opener.pinyin);
  expect(api.pinyinOf).not.toHaveBeenCalled();
  turn("agent", "喝茶吗？(Tea?)");
  turn("user", "好(OK)");
  expect(lines().slice(1)).toEqual(["小雅: 喝茶吗？Tea?", "You: 好(OK)"]);
  await vi.waitFor(() => {
    expect(vi.mocked(api.pinyinOf).mock.calls.map(([, zh]) => zh)).toContain(
      "喝茶吗？",
    );
  });
  expect(screen.getByText(opener.hanzi)).toBeDefined();
});

// docs/contracts/app.md, A server that sleeps.
test("a talk that waited begins only with the app in front", async () => {
  const shown = vi.spyOn(document, "visibilityState", "get");
  shown.mockReturnValue("visible");
  await learner();
  const wakeUp = sleepingServer();
  show();
  // Once the talk has set out, and is waiting.
  await vi.waitFor(() => {
    expect(loadSdk).toHaveBeenCalled();
  });
  await settled();
  expect(api.startTalk).not.toHaveBeenCalled();
  shown.mockReturnValue("hidden");
  wakeUp();
  // Longer than the talk waits for those left open (useTalk.ts), so that it
  // would have begun, were it to.
  await act(() => new Promise((done) => setTimeout(done, 4_000)));
  expect(api.startTalk).not.toHaveBeenCalled();
  shown.mockReturnValue("visible");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await vi.waitFor(
    () => {
      expect(api.startTalk).toHaveBeenCalled();
    },
    { timeout: 10_000 },
  );
});
