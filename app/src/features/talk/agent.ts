// The call with 小雅, over ElevenLabs' own SDK (@elevenlabs/client). The SDK is
// loaded when a talk starts and never with the app.

import type { Routes } from "../../lib/api-types";

export interface Turn {
  speaker: "agent" | "user";
  zh: string;
}

export interface CallEvents {
  turn: (turn: Turn) => void;
  // 小雅 was talked over: her last turn ends where she stopped.
  cut: (whole: string, said: string) => void;
  speaking: (speaking: boolean) => void;
  // The call is over, by 小雅's end, ours, or a fault.
  ended: (fault: boolean) => void;
}

// Its file is not stored with the app (sw/build.ts).
export const loadSdk = () => import("./elevenLabsSdk");

export async function startCall(
  connection: Routes["POST /talk/sessions"]["answer"]["connection"],
  on: CallEvents,
) {
  const { Conversation } = await loadSdk();
  const call = await Conversation.startSession({
    conversationToken: connection.conversationToken,
    connectionType: "webrtc",
    textOnly: false,
    dynamicVariables: connection.dynamicVariables,
    overrides: {
      agent: { firstMessage: connection.firstMessage },
      tts: { speed: connection.speed },
    },
    stripAudioTags: true,
    onMessage: ({ role, message }) => {
      on.turn({ speaker: role, zh: message });
    },
    onAgentResponseCorrection: (correction) => {
      on.cut(
        correction.original_agent_response,
        correction.corrected_agent_response,
      );
    },
    onModeChange: ({ mode }) => {
      on.speaking(mode === "speaking");
    },
    onDisconnect: ({ reason }) => {
      on.ended(reason === "error");
    },
  });
  return {
    id: call.getId(),
    mute: (muted: boolean) => {
      call.setMicMuted(muted);
    },
    hangUp: () => call.endSession().catch(() => undefined),
  };
}
