// The call with 小雅, over ElevenLabs' own SDK (@elevenlabs/client). The SDK is
// loaded when a talk starts and never with the app.

import type { Routes } from "../../lib/api-types";

// A correction 小雅 shows for something the learner said.
export interface Tip {
  zh: string;
  pinyin: string;
  note: string;
}

export interface Turn {
  speaker: "agent" | "user";
  zh: string;
}

export interface CallEvents {
  turn: (turn: Turn) => void;
  // 小雅 was talked over: her last turn ends where she stopped.
  cut: (whole: string, said: string) => void;
  speaking: (speaking: boolean) => void;
  tip: (tip: Tip) => void;
  // The call is over, by 小雅's end, ours, or a fault.
  ended: (fault: boolean) => void;
}

// Why LiveKit's room closed when the service closed it on purpose: its numbers
// for PARTICIPANT_REMOVED, ROOM_DELETED and ROOM_CLOSED.
const CLOSED_ON_PURPOSE: ReadonlySet<number> = new Set([4, 5, 10]);

// The SDK tells a room closed on purpose from a lost one only in what the room
// itself says (its own report of both is "connection_state_changed").
interface Room {
  on: (event: "disconnected", heard: (why?: number) => void) => void;
}

// Its file is not stored with the app (sw/build.ts).
export const loadSdk = () => import("./elevenLabsSdk");

// The most a tip may hold, in characters, so that it fits the list at 390 px:
// a sentence, its sound and a short note.
const TIP_ZH = 40;
const TIP_PINYIN = 200;
const TIP_NOTE = 200;
const length = (text: string) => Array.from(text).length;

export async function startCall(
  connection: Routes["POST /talk/sessions"]["answer"]["connection"],
  on: CallEvents,
) {
  const { Conversation } = await loadSdk();
  let closed: number | undefined;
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
    // The tools of server/talk_agent/tools.json. What they are given is the
    // model's own, so it is looked at before it is shown.
    clientTools: {
      emit_inline_tip: ({ zh, pinyin, note }: Partial<Tip>) => {
        const text = (part: unknown) =>
          typeof part === "string" ? part.trim() : "";
        const [natural, why] = [text(zh), text(note)];
        // More than a sentence, or no Chinese at all, is no tip.
        if (!/\p{Script=Han}/u.test(natural) || length(natural) > TIP_ZH)
          return;
        if (!why) return;
        const sound = text(pinyin);
        on.tip({
          zh: natural,
          pinyin: length(sound) > TIP_PINYIN ? "" : sound,
          note:
            length(why) > TIP_NOTE
              ? `${Array.from(why)
                  .slice(0, TIP_NOTE - 1)
                  .join("")}…`
              : why,
        });
      },
    },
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
    onDisconnect: (details) => {
      // Out of time, and a room closed on purpose, are a talk's normal end.
      const normal =
        (details.reason === "error" &&
          details.context.type === "max_duration_exceeded") ||
        (closed !== undefined && CLOSED_ON_PURPOSE.has(closed));
      on.ended(details.reason === "error" && !normal);
    },
  });
  // The SDK shows its room to no caller. The room speaks before the SDK has
  // cleared up and reported, so the reason is here by then.
  const { connection: link } = call as unknown as {
    connection?: { getRoom?: () => Room };
  };
  link?.getRoom?.().on("disconnected", (why) => {
    closed = why;
  });
  return {
    id: call.getId(),
    mute: (muted: boolean) => {
      call.setMicMuted(muted);
    },
    hangUp: () => call.endSession().catch(() => undefined),
  };
}
