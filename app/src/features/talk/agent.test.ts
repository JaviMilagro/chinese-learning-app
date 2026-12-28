// What the app asks of ElevenLabs' SDK, and what it makes of what comes back.

import { expect, test, vi } from "vitest";
import { startCall } from "./agent";
import { reports } from "./test-reports";

const sdk = vi.hoisted(() => ({ startSession: vi.fn() }));
vi.mock("@elevenlabs/client", () => ({ Conversation: sdk }));

interface Options {
  onMessage: (message: { role: string; message: string }) => void;
  onAgentResponseCorrection: (correction: object) => void;
  onModeChange: (change: { mode: string }) => void;
  onDisconnect: (details: {
    reason: string;
    context?: { type: string };
  }) => void;
}

// A call, and what it reports to.
async function dialled() {
  const on = reports();
  await startCall(
    {
      conversationToken: "token",
      dynamicVariables: {},
      firstMessage: "你好！",
      speed: 1,
    },
    on,
  );
  return on;
}

test("the call is made as the server said, and reports what happens", async () => {
  const session = {
    getId: () => "conv_1",
    setMicMuted: vi.fn(),
    endSession: vi.fn().mockRejectedValue(new Error("already gone")),
  };
  sdk.startSession.mockResolvedValue(session);
  const on = reports();
  const call = await startCall(
    {
      conversationToken: "token",
      dynamicVariables: { hsk_level: 2 },
      firstMessage: "你好！",
      speed: 0.9,
    },
    on,
  );
  expect(sdk.startSession).toHaveBeenCalledWith(
    expect.objectContaining({
      conversationToken: "token",
      connectionType: "webrtc",
      dynamicVariables: { hsk_level: 2 },
      overrides: { agent: { firstMessage: "你好！" }, tts: { speed: 0.9 } },
      stripAudioTags: true,
    }),
  );
  const options = sdk.startSession.mock.calls[0]?.[0] as Options;
  options.onMessage({ role: "user", message: "好" });
  expect(on.turn).toHaveBeenCalledWith({ speaker: "user", zh: "好" });
  options.onAgentResponseCorrection({
    original_agent_response: "你好吗？",
    corrected_agent_response: "你好",
  });
  expect(on.cut).toHaveBeenCalledWith("你好吗？", "你好");
  options.onModeChange({ mode: "speaking" });
  options.onModeChange({ mode: "listening" });
  expect(on.speaking.mock.calls).toEqual([[true], [false]]);
  options.onDisconnect({ reason: "agent" });
  options.onDisconnect({
    reason: "error",
    context: { type: "connection_state_changed" },
  });
  expect(on.ended.mock.calls).toEqual([[false], [true]]);
  expect(call.id).toBe("conv_1");
  call.mute(true);
  expect(session.setMicMuted).toHaveBeenCalledWith(true);
  // A call that is over already is no failure to hang up.
  await expect(call.hangUp()).resolves.toBeUndefined();
});

// What @elevenlabs/client 1.45.0 reports, with what LiveKit's room said just
// before it, if it said anything: the reason is its own number.
const lost = { reason: "error", context: { type: "connection_state_changed" } };
test.each([
  ["小雅 ended it", { reason: "agent" }, undefined, false],
  ["we ended it", { reason: "user" }, 1, false],
  [
    "it ran out of time",
    { reason: "error", context: { type: "max_duration_exceeded" } },
    undefined,
    false,
  ],
  ["小雅 was removed from the room", lost, 4, false],
  ["the room was deleted", lost, 5, false],
  ["the room was closed", lost, 10, false],
  ["the server shut down", lost, 3, true],
  ["the connection timed out", lost, 14, true],
  ["nothing says why", lost, undefined, true],
])("%s", async (_, details, why, fault) => {
  let heard: (why?: number) => void = () => undefined;
  const room = {
    on: (event: string, listener: (why?: number) => void) => {
      if (event === "disconnected") heard = listener;
    },
  };
  sdk.startSession.mockReset().mockResolvedValue({
    getId: () => "conv_1",
    connection: { getRoom: () => room },
  });
  const on = await dialled();
  if (why !== undefined) heard(why);
  (sdk.startSession.mock.calls[0]?.[0] as Options).onDisconnect(details);
  expect(on.ended).toHaveBeenCalledWith(fault);
});

// A call, and the tool its tips arrive by.
async function tips() {
  sdk.startSession.mockResolvedValue({ getId: () => "conv_1" });
  const on = await dialled();
  const { clientTools } = sdk.startSession.mock.lastCall?.[0] as {
    clientTools: { emit_inline_tip: (given: object) => void };
  };
  return { on, tell: clientTools.emit_inline_tip };
}

test("a tip is passed on, and one that says nothing is not", async () => {
  const { on, tell } = await tips();
  tell({ zh: " 两碗米饭 ", pinyin: "liǎng wǎn mǐfàn", note: "Use 碗." });
  tell({ zh: "两碗米饭", note: "Use 碗.", grammarId: "G1-001" });
  tell({ zh: "", pinyin: "a", note: "b" });
  tell({ zh: "好", pinyin: "hǎo", note: "  " });
  tell({ zh: 2, note: "b" });
  tell({});
  expect(on.tip.mock.calls).toEqual([
    [{ zh: "两碗米饭", pinyin: "liǎng wǎn mǐfàn", note: "Use 碗." }],
    [{ zh: "两碗米饭", pinyin: "", note: "Use 碗." }],
  ]);
});

// A call whose room is not open until the test says, and what is sent to it.
async function inRoom() {
  const sendUserMessage = vi.fn();
  const room = { open: false };
  sdk.startSession.mockResolvedValue({
    getId: () => "conv_1",
    sendUserMessage,
    isOpen: () => room.open,
  });
  const on = reports();
  const call = await startCall(
    {
      conversationToken: "token",
      dynamicVariables: {},
      firstMessage: "你好！",
      speed: 1,
    },
    on,
  );
  return { sendUserMessage, room, on, call };
}

// What the SDK reports as said, to the call started last.
const messageHandler = () =>
  (
    sdk.startSession.mock.lastCall?.[0] as {
      onMessage: (said: { role: string; message: string }) => void;
    }
  ).onMessage;

test("asking for help is sent as the agent's prompt names it", async () => {
  const { sendUserMessage, room, on, call } = await inRoom();
  expect(call.askHelp()).toBe(false);
  expect(sendUserMessage).not.toHaveBeenCalled();
  room.open = true;
  expect(call.askHelp()).toBe(true);
  expect(sendUserMessage.mock.calls).toEqual([["user_requested_help"]]);
  // Sent back as if the learner had said it, it is no turn of theirs.
  const onMessage = messageHandler();
  onMessage({ role: "user", message: "user_requested_help" });
  // What the service sends for a silence or a noise, seen on 27 Dec 2026.
  onMessage({ role: "user", message: "..." });
  onMessage({ role: "user", message: "我很好" });
  expect(on.turn.mock.calls).toEqual([[{ speaker: "user", zh: "我很好" }]]);
});

// A call, and the tool its help arrives by.
async function helps() {
  sdk.startSession.mockResolvedValue({ getId: () => "conv_1" });
  const on = await dialled();
  const { clientTools } = sdk.startSession.mock.lastCall?.[0] as {
    clientTools: { emit_help_suggestions: (given: object) => void };
  };
  return { on, tell: clientTools.emit_help_suggestions };
}

test("help is passed on with the replies that have words", async () => {
  const { on, tell } = await helps();
  tell({
    lastLineEn: " What did you do? ",
    zh1: "我看书。",
    pinyin1: "Wǒ kàn shū.",
    english1: "I read.",
    zh2: " ",
    pinyin2: "a",
    english2: "b",
  });
  tell({ zh2: "我睡觉。", pinyin2: 3 });
  tell({ lastLineEn: "Hello", zh1: 1 });
  tell({ lastLineEn: "  ", english1: "nothing to say" });
  tell({});
  expect(on.help.mock.calls).toEqual([
    [
      {
        lastLineEn: "What did you do?",
        replies: [
          { zh: "我看书。", pinyin: "Wǒ kàn shū.", english: "I read." },
        ],
      },
    ],
    [
      {
        lastLineEn: "",
        replies: [{ zh: "我睡觉。", pinyin: "", english: "" }],
      },
    ],
    [{ lastLineEn: "Hello", replies: [] }],
  ]);
});

test("a tip is no longer than fits the screen, and has Chinese in it", async () => {
  const { on, tell } = await tips();
  // At the limits, each character counted once.
  const zh = "𠀀".repeat(40);
  const pinyin = "a".repeat(200);
  const note = "b".repeat(200);
  tell({ zh, pinyin, note });
  tell({ zh: `${zh}好`, note });
  tell({ zh: "latin only", note });
  tell({ zh: "好", pinyin: `${pinyin}a`, note: `${note}b` });
  expect(on.tip.mock.calls).toEqual([
    [{ zh, pinyin, note }],
    [{ zh: "好", pinyin: "", note: `${"b".repeat(199)}…` }],
  ]);
});

test("help is no longer than fits the drawer, and its replies are Chinese", async () => {
  const { on, tell } = await helps();
  const zh = "好".repeat(40);
  tell({
    lastLineEn: "a".repeat(301),
    zh1: zh,
    pinyin1: "b".repeat(201),
    english1: "c".repeat(201),
    zh2: `${zh}好`,
  });
  tell({ zh1: "Latin only" });
  expect(on.help.mock.calls).toEqual([
    [
      {
        lastLineEn: `${"a".repeat(299)}…`,
        replies: [{ zh, pinyin: "", english: `${"c".repeat(199)}…` }],
      },
    ],
  ]);
});

test("a taken starter is sent as the prompt names it, and is no turn", async () => {
  const { sendUserMessage, room, on, call } = await inRoom();
  expect(call.askStarter("说说你的家人。")).toBe(false);
  expect(sendUserMessage).not.toHaveBeenCalled();
  room.open = true;
  expect(call.askStarter("说说你的家人。")).toBe(true);
  expect(sendUserMessage.mock.calls).toEqual([
    ["starter_picked: 说说你的家人。"],
  ]);
  const onMessage = messageHandler();
  onMessage({ role: "user", message: "starter_picked: 说说你的家人。" });
  expect(on.turn).not.toHaveBeenCalled();
});

// The link's rules are those of docs/talk-to-me.md §8, "Connection lost".
// A call in a room that says what the test tells it to.
async function inLivekit(session: object = {}) {
  const heard = new Map<string, (data: Uint8Array) => void>();
  const room = {
    on: (event: string, listener: (data: Uint8Array) => void) => {
      heard.set(event, listener);
    },
  };
  const endSession = vi.fn().mockResolvedValue(undefined);
  sdk.startSession.mockReset().mockResolvedValue({
    getId: () => "conv_1",
    connection: { getRoom: () => room },
    endSession,
    ...session,
  });
  vi.useFakeTimers();
  const on = reports();
  const handle = await startCall(
    {
      conversationToken: "token",
      dynamicVariables: {},
      firstMessage: "你好！",
      speed: 1,
    },
    on,
  );
  // A "dataReceived" is the service's ping, unless said to be another message.
  const hear = (event: string, type = "ping") =>
    heard.get(event)?.(new TextEncoder().encode(JSON.stringify({ type })));
  const told = () => on.link.mock.calls.map(([link]) => link as string);
  return { on, hear, told, handle };
}
const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);
// The service's own beat, for a while.
async function beat(hear: (event: string) => void, seconds: number) {
  for (let at = 0; at < seconds; at += 2) {
    hear("dataReceived");
    await wait(2);
  }
}

test("the learner's voice is told as the room hears it, not another's", async () => {
  let speakers: (given: { isLocal: boolean }[]) => void = () => undefined;
  const room = {
    on: (event: string, listener: typeof speakers) => {
      if (event === "activeSpeakersChanged") speakers = listener;
    },
  };
  sdk.startSession.mockReset().mockResolvedValue({
    getId: () => "conv_1",
    connection: { getRoom: () => room },
  });
  const on = await dialled();
  speakers([{ isLocal: false }, { isLocal: true }]);
  speakers([{ isLocal: false }]);
  speakers([]);
  expect(on.voice.mock.calls).toEqual([[true], [false], [false]]);
});

test("a service gone silent is said to be lost at 10 s, and over at 20 s", async () => {
  const { on, hear, told } = await inLivekit();
  await beat(hear, 30);
  hear("dataReceived");
  expect(told()).toEqual([]);
  await wait(4);
  expect(told()).toEqual(["away"]);
  await wait(5.9);
  expect(told()).toEqual(["away"]);
  await wait(0.1);
  expect(told()).toEqual(["away", "lost"]);
  await wait(9.9);
  expect(on.ended).not.toHaveBeenCalled();
  await wait(0.1);
  expect(on.ended.mock.calls).toEqual([[true]]);
});

test.each(["offline", "reconnecting", "signalReconnecting"])(
  "%s is said at once, and a drop that comes back goes on",
  async (sign) => {
    const { on, hear, told } = await inLivekit();
    hear("dataReceived");
    if (sign === "offline") dispatchEvent(new Event(sign));
    else hear(sign);
    expect(told()).toEqual(["away"]);
    await wait(8);
    await beat(hear, 30);
    expect(told()).toEqual(["away", "here"]);
    expect(on.ended).not.toHaveBeenCalled();
  },
);

test("a network back is not the service back, but a room back is", async () => {
  const { on, hear, told } = await inLivekit();
  hear("dataReceived");
  dispatchEvent(new Event("offline"));
  dispatchEvent(new Event("online"));
  expect(told()).toEqual(["away"]);
  hear("reconnected");
  expect(told()).toEqual(["away", "here"]);
  // Its beat is waited for again.
  await wait(20);
  expect(on.ended.mock.calls).toEqual([[true]]);
});

test("before its first ping, only the browser and the room are believed", async () => {
  const { on, hear, told } = await inLivekit();
  hear("dataReceived", "conversation_initiation_metadata");
  hear("dataReceived", "agent_response");
  await wait(60);
  dispatchEvent(new Event("offline"));
  dispatchEvent(new Event("online"));
  await wait(60);
  expect(told()).toEqual(["away", "here"]);
  expect(on.ended).not.toHaveBeenCalled();
});

test.each(["hung up", "ended"])(
  "a call %s is watched no longer",
  async (how) => {
    const { on, hear, told, handle } = await inLivekit();
    hear("dataReceived");
    const options = sdk.startSession.mock.calls[0]?.[0] as Options;
    if (how === "ended") options.onDisconnect({ reason: "agent" });
    else await handle.hangUp();
    on.ended.mockClear();
    dispatchEvent(new Event("offline"));
    await wait(30);
    expect(told()).toEqual([]);
    expect(on.ended).not.toHaveBeenCalled();
  },
);

test("nothing is sent while the link is not there", async () => {
  const sendUserMessage = vi.fn();
  const { hear, handle } = await inLivekit({
    sendUserMessage,
    isOpen: () => true,
  });
  hear("reconnecting");
  expect(handle.askHelp()).toBe(false);
  expect(handle.askStarter("你呢？")).toBe(false);
  expect(sendUserMessage).not.toHaveBeenCalled();
  hear("reconnected");
  expect(handle.askStarter("你呢？")).toBe(true);
});

test("a call hung up while its link is away tells and ends nothing", async () => {
  const { on, hear, told, handle } = await inLivekit();
  hear("reconnecting");
  await handle.hangUp();
  // What the room still brings is heard no more.
  hear("dataReceived");
  await wait(30);
  expect(told()).toEqual(["away"]);
  expect(on.ended).not.toHaveBeenCalled();
});

test("a call over before it is set up is never watched", async () => {
  sdk.startSession.mockReset().mockImplementation((options: Options) => {
    options.onDisconnect({ reason: "agent" });
    return Promise.resolve({ getId: () => "conv_1" });
  });
  vi.useFakeTimers();
  const on = await dialled();
  dispatchEvent(new Event("offline"));
  await wait(30);
  expect(on.link).not.toHaveBeenCalled();
  expect(on.ended.mock.calls).toEqual([[false]]);
});
