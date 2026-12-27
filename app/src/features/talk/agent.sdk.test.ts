// How a call ends, through the pinned SDK's own code: only its transport is
// stood in, so an upgrade that moves what agent.ts reads fails here.

import { WebRTCConnection } from "@elevenlabs/client";
import { setSetupStrategy } from "@elevenlabs/client/internal";
import { expect, test, vi } from "vitest";
import { startCall } from "./agent";

test.each([
  // LiveKit's numbers: ROOM_DELETED and SERVER_SHUTDOWN.
  [5, false],
  [3, true],
])("a room closed for reason %i is a fault: %s", async (why, fault) => {
  const heard = new Map<string, ((value: unknown) => void)[]>();
  const room = {
    on: (event: string, listener: (value: unknown) => void) => {
      heard.set(event, [...(heard.get(event) ?? []), listener]);
    },
    localParticipant: { audioTrackPublications: new Map() },
    disconnect: () => Promise.resolve(),
  };
  const Connection = WebRTCConnection as unknown as new (
    ...args: unknown[]
  ) => WebRTCConnection;
  const format = { format: "pcm", sampleRate: 48000 };
  const silent = { close: () => Promise.resolve(), setVolume: () => undefined };
  setSetupStrategy(() =>
    Promise.resolve({
      connection: new Connection(room, "conv_1", format, format, {}),
      input: silent,
      output: silent,
      playbackEventTarget: null,
      detach: () => Promise.resolve(),
    } as never),
  );
  const ended = vi.fn();
  await startCall(
    {
      conversationToken: "token",
      dynamicVariables: {},
      firstMessage: "你好！",
      speed: 1,
    },
    {
      turn: vi.fn(),
      cut: vi.fn(),
      speaking: vi.fn(),
      tip: vi.fn(),
      help: vi.fn(),
      heard: vi.fn(),
      ended,
    },
  );
  // As LiveKit reports a closed room: its state, then the reason.
  for (const listener of heard.get("connectionStateChanged") ?? [])
    listener("disconnected");
  for (const listener of heard.get("disconnected") ?? []) listener(why);
  await vi.waitFor(() => {
    expect(ended).toHaveBeenCalledWith(fault);
  });
});
