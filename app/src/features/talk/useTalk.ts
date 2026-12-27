// One talk, from the request for it to its finish (docs/contracts/api.md, Talk
// To Me). Leaving the screen hangs up and finishes it.

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../data/api";
import { setTalkOpen } from "../../data/functions";
import type { Routes } from "../../lib/api-types";
import { loadSdk, startCall, type Turn } from "./agent";
import { finishKept, finishTalk, holdTalk } from "./finish";

export type TalkStart = Omit<Routes["POST /talk/sessions"]["body"], "id">;

// As the server takes a turn: no NUL, no half of a character pair, and at most
// 500 characters.
const clean = (text: string) =>
  Array.from(text.replaceAll("\0", "").replace(/\p{Cs}/gu, "\uFFFD"))
    .slice(0, 500)
    .join("");
const MOST_TURNS = 200;

export type Phase =
  "connecting" | "live" | "ended" | "lost" | "full" | "failed";

export function useTalk({ level, topicId, englishHelp }: TalkStart) {
  const [phase, setPhase] = useState<Phase>("connecting");
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const mute = useRef<(muted: boolean) => void>(() => undefined);

  useEffect(() => {
    const id = crypto.randomUUID();
    const said: Turn[] = [];
    // Read through a function: it changes while something is awaited.
    let left = false;
    const gone = () => left;
    // Whether the start was sent, and whether the server has answered it.
    let asked = false;
    let booked = false;
    let finished = false;
    let release: () => void = () => undefined;
    let limit: number | undefined;
    let dialled: ReturnType<typeof startCall> | undefined;
    const show = () => {
      setTurns([...said]);
    };
    // Once, and after the call is over: the server counts its length.
    const finish = async () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(limit);
      const call = await dialled?.catch(() => undefined);
      await call?.hangUp();
      await finishTalk(id, {
        conversationId: call?.id ?? null,
        turns: said.map((turn) => ({ ...turn, asrLowConfidence: false })),
      });
      release();
    };
    const start = async () => {
      // Before the start: a file that cannot be fetched books no talking time.
      await loadSdk();
      // Also before it: the talks left open are finished.
      if (!gone()) await finishKept().catch(() => undefined);
      if (gone()) return;
      release = holdTalk(id);
      // Kept before the start is sent: a page that goes now has booked too.
      await setTalkOpen(id, true).catch(() => undefined);
      if (gone()) {
        await setTalkOpen(id, false).catch(() => undefined);
        release();
        return;
      }
      asked = true;
      const { connection, maxSeconds } = await api.startTalk({
        id,
        level,
        topicId,
        englishHelp,
      });
      booked = true;
      // Left meanwhile: the seconds reserved go back.
      if (gone()) {
        await finish();
        return;
      }
      dialled = startCall(connection, {
        turn: ({ speaker, zh }) => {
          if (said.length >= MOST_TURNS || !zh.trim()) return;
          said.push({ speaker, zh: clean(zh) });
          show();
        },
        cut: (whole, heard) => {
          const at = said.findLastIndex(
            (turn) => turn.speaker === "agent" && turn.zh === clean(whole),
          );
          if (at < 0) return;
          if (heard.trim()) said[at] = { speaker: "agent", zh: clean(heard) };
          else said.splice(at, 1);
          show();
        },
        speaking: setSpeaking,
        ended: (fault) => {
          if (finished) return;
          setPhase(fault ? "lost" : "ended");
          void finish();
        },
      });
      const call = await dialled;
      mute.current = call.mute;
      setPhase((now) => (now === "connecting" ? "live" : now));
      // Over already: left, or ended while it connected.
      if (finished) return;
      // At the time booked, counted from when it connected. The agent's own
      // limit is the second guard.
      limit = window.setTimeout(() => {
        setPhase("ended");
        void finish();
      }, maxSeconds * 1000);
    };
    start().catch((error: unknown) => {
      const full = error instanceof ApiError && error.code === "cap_reached";
      setPhase(full ? "full" : "failed");
      // A start with no answer may have booked the time all the same.
      if (asked && !full) void finish();
      else
        void setTalkOpen(id, false)
          .catch(() => undefined)
          .then(release);
    });
    return () => {
      left = true;
      if (booked) void finish();
    };
  }, [level, topicId, englishHelp]);

  return {
    phase,
    turns,
    speaking,
    muted,
    toggleMute: () => {
      mute.current(!muted);
      setMuted(!muted);
    },
  };
}
