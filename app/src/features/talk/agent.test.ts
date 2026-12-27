// What the app asks of ElevenLabs' SDK, and what it makes of what comes back.

import { expect, test, vi } from "vitest";
import { startCall } from "./agent";

const sdk = vi.hoisted(() => ({ startSession: vi.fn() }));
vi.mock("@elevenlabs/client", () => ({ Conversation: sdk }));

interface Options {
  onMessage: (message: { role: string; message: string }) => void;
  onAgentResponseCorrection: (correction: object) => void;
  onModeChange: (change: { mode: string }) => void;
  onDisconnect: (details: { reason: string }) => void;
}

test("the call is made as the server said, and reports what happens", async () => {
  const session = {
    getId: () => "conv_1",
    setMicMuted: vi.fn(),
    endSession: vi.fn().mockRejectedValue(new Error("already gone")),
  };
  sdk.startSession.mockResolvedValue(session);
  const on = { turn: vi.fn(), cut: vi.fn(), speaking: vi.fn(), ended: vi.fn() };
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
  options.onDisconnect({ reason: "error" });
  expect(on.ended.mock.calls).toEqual([[false], [true]]);
  expect(call.id).toBe("conv_1");
  call.mute(true);
  expect(session.setMicMuted).toHaveBeenCalledWith(true);
  // A call that is over already is no failure to hang up.
  await expect(call.hangUp()).resolves.toBeUndefined();
});
