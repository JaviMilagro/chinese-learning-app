// The call with 小雅, over ElevenLabs' own SDK (@elevenlabs/client). The SDK is
// loaded when a talk starts and never with the app.

import type { Routes } from "../../lib/api-types";
import { hasHanzi } from "../../lib/pinyin";
import { watchLink, type Link, type Room } from "./link";

// A correction 小雅 shows for something the learner said.
export interface Tip {
  zh: string;
  pinyin: string;
  note: string;
}

// What 小雅 gives a learner who is stuck.
export interface Help {
  lastLineEn: string;
  replies: { zh: string; pinyin: string; english: string }[];
}

// What her prompt takes for the learner asking (server/talk_agent/agent.json).
const STUCK = "user_requested_help";
const PICKED = "starter_picked: ";

// A part of a tool's call, where it is text at all.
const text = (part: unknown) => (typeof part === "string" ? part.trim() : "");

export interface Turn {
  speaker: "agent" | "user";
  zh: string;
}

export interface CallEvents {
  turn: (turn: Turn) => void;
  // 小雅 was talked over: her last turn ends where she stopped.
  cut: (whole: string, said: string) => void;
  speaking: (speaking: boolean) => void;
  // Whether the learner's voice is heard, before any of it is written.
  voice: (heard: boolean) => void;
  tip: (tip: Tip) => void;
  help: (help: Help) => void;
  link: (link: Link) => void;
  // The call is over, by 小雅's end, ours, or a fault.
  ended: (fault: boolean) => void;
}

// Why LiveKit's room closed when the service closed it on purpose: its numbers
// for PARTICIPANT_REMOVED, ROOM_DELETED and ROOM_CLOSED.
const CLOSED_ON_PURPOSE: ReadonlySet<number> = new Set([4, 5, 10]);

// Its file is not stored with the app (sw/build.ts).
export const loadSdk = () => import("./elevenLabsSdk");

// The most a tip may hold, in characters, so that it fits the list at 390 px:
// a sentence, its sound and a short note.
const TIP_ZH = 40;
const TIP_PINYIN = 200;
const TIP_NOTE = 200;
const length = (text: string) => Array.from(text).length;
const cut = (text: string, most: number) =>
  length(text) > most
    ? `${Array.from(text)
        .slice(0, most - 1)
        .join("")}…`
    : text;
// The same for the help drawer. Its replies are a sentence each, as a tip's;
// the English of her line is one or two, and that of a reply one.
const HELP_LINE = 300;
const HELP_ENGLISH = 200;

export async function startCall(
  connection: Routes["POST /talk/sessions"]["answer"]["connection"],
  on: CallEvents,
) {
  const { Conversation } = await loadSdk();
  let closed: number | undefined;
  let unwatch: () => void = () => undefined;
  // It may end while it is still being set up.
  let over = false;
  // Read through a function: it changes while the session starts.
  const isOver = () => over;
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
        const [natural, why] = [text(zh), text(note)];
        // More than a sentence, or no Chinese at all, is no tip.
        if (!hasHanzi(natural) || length(natural) > TIP_ZH) return;
        if (!why) return;
        const sound = text(pinyin);
        on.tip({
          zh: natural,
          pinyin: length(sound) > TIP_PINYIN ? "" : sound,
          note: cut(why, TIP_NOTE),
        });
      },
      emit_help_suggestions: (given: Record<string, unknown>) => {
        const lastLineEn = cut(text(given.lastLineEn), HELP_LINE);
        const replies = ["1", "2"]
          .map((n) => {
            const sound = text(given[`pinyin${n}`]);
            return {
              zh: text(given[`zh${n}`]),
              pinyin: length(sound) > TIP_PINYIN ? "" : sound,
              english: cut(text(given[`english${n}`]), HELP_ENGLISH),
            };
          })
          .filter(({ zh }) => hasHanzi(zh) && length(zh) <= TIP_ZH);
        if (lastLineEn || replies.length) on.help({ lastLineEn, replies });
      },
    },
    onMessage: ({ role, message }) => {
      // Nothing the learner said: what we send for them, and the "..." the
      // service writes for a silence or a noise.
      if (
        role === "user" &&
        (message === STUCK ||
          message.startsWith(PICKED) ||
          !/[\p{L}\p{N}]/u.test(message))
      )
        return;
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
      over = true;
      unwatch();
      // Out of time, and a room closed on purpose, are a talk's normal end.
      const normal =
        (details.reason === "error" &&
          details.context.type === "max_duration_exceeded") ||
        (closed !== undefined && CLOSED_ON_PURPOSE.has(closed));
      on.ended(details.reason === "error" && !normal);
    },
  });
  // The SDK shows its room to no caller. The room speaks before the SDK has
  // cleared up and reported, so the reason is here by then: it alone tells a
  // room closed on purpose from a lost one (the SDK's report of both is
  // "connection_state_changed").
  const { connection: made } = call as unknown as {
    connection?: { getRoom?: () => Room };
  };
  const room = made?.getRoom?.();
  room?.on("disconnected", (why) => {
    closed = why as number | undefined;
  });
  room?.on("activeSpeakersChanged", (speakers) => {
    on.voice((speakers as { isLocal: boolean }[]).some((one) => one.isLocal));
  });
  const hangUp = () => {
    unwatch();
    return call.endSession().catch(() => undefined);
  };
  // What is sent over a link that is not there is lost, though the SDK takes it.
  let link: Link = "here";
  const open = () => link === "here" && call.isOpen();
  if (!isOver())
    unwatch = watchLink(
      room,
      (now) => {
        link = now;
        on.link(now);
      },
      () => {
        on.ended(true);
      },
    );
  return {
    id: call.getId(),
    mute: (muted: boolean) => {
      call.setMicMuted(muted);
    },
    // Whether it went: the SDK drops what is sent with the room not connected,
    // and a room that has not noticed a cut loses it too.
    askHelp: () => {
      if (!open()) return false;
      call.sendUserMessage(STUCK);
      return true;
    },
    askStarter: (question: string) => {
      if (!open()) return false;
      call.sendUserMessage(PICKED + question);
      return true;
    },
    hangUp,
  };
}
