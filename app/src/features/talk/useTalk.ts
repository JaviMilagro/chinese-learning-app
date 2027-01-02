// One talk, from the request for it to its finish (docs/contracts/api.md, Talk
// To Me). Leaving the screen hangs up and finishes it.

import { useEffect, useRef, useState } from "react";
import { api, ApiError, NoAnswer } from "../../data/api";
import { setTalk } from "../../data/functions";
import { awake, ready } from "../../data/wake";
import type { Routes } from "../../lib/api-types";
import { refusal, type MicTrouble } from "../../lib/microphone";
import { loadSdk, startCall, type Help, type Tip, type Turn } from "./agent";
import type { Link } from "./link";
import { watchSilence } from "./silence";
import type { Finished } from "./Feedback";
import { finishKept, finishTalk, holdTalk } from "./finish";

type Finish = Routes["POST /talk/sessions/{id}/finish"]["body"];

export type TalkStart = Omit<Routes["POST /talk/sessions"]["body"], "id">;

// As the server takes a turn: no NUL, no half of a character pair, and at most
// 500 characters.
const clean = (text: string) =>
  Array.from(text.replaceAll("\0", "").replace(/\p{Cs}/gu, "\uFFFD"))
    .slice(0, 500)
    .join("");
const MOST_TURNS = 200;
// How long 小雅 has to answer a learner who is stuck.
const HELP_WAIT_MS = 15_000;

// A turn as the screen shows it: the learner's may have a correction.
export interface Said extends Turn {
  // Its own for as long as it stands, wherever it stands.
  id: number;
  tip?: Tip & { id: number };
}
// The longest a talk waits for the finishes of the ones left open.
const KEPT_WAIT_MS = 3000;
// The call asks for the microphone again: one gone by then is said as one that
// was never there.
const MIC_GONE = ["NotAllowedError", "NotFoundError", "NotReadableError"];

// An answer about the microphone that takes longer is being asked of the learner.
const AT_ONCE_MS = 500;

// Resolves once the page is in view.
const inView = () =>
  new Promise<void>((done) => {
    const look = () => {
      if (document.visibilityState === "hidden") return;
      document.removeEventListener("visibilitychange", look);
      done();
    };
    document.addEventListener("visibilitychange", look);
    look();
  });

// How long before the end of its time a talk says so.
const ENDING_MS = 30_000;

export type Phase =
  | "connecting"
  // The browser asks for the microphone.
  | "asking"
  | "live"
  | "ended"
  | "lost"
  | "full"
  // The server cannot give talks until the owner acts: asking again is no use.
  | "closed"
  | "failed"
  | MicTrouble;

export function useTalk({ level, topicId, englishHelp }: TalkStart) {
  const [phase, setPhase] = useState<Phase>("connecting");
  const [turns, setTurns] = useState<readonly Said[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [link, setLink] = useState<Link>("here");
  // The help drawer: whether it is open, and what 小雅 has given for it.
  const [help, setHelp] = useState<{
    open: boolean;
    found?: Help | undefined;
    // An ask that got no answer, or could not be sent.
    unanswered?: boolean;
  }>({ open: false });
  const ask = useRef<() => void>(() => undefined);
  const pick = useRef<(question: string) => boolean>(() => false);
  // Whether the time booked is about to run out.
  const [ending, setEnding] = useState(false);
  // Whether it is about to end for the learner's silence.
  const [quiet, setQuiet] = useState(false);
  // When the server says a day's limit ends.
  const [resetsAt, setResetsAt] = useState<string>();
  // A starter was asked of 小雅.
  const [taken, setTaken] = useState(false);
  // A tapped starter that could not be sent.
  const [unsent, setUnsent] = useState(false);
  // The talk's own id, once there is one.
  const [session, setSession] = useState<string>();
  // A tap that shows the learner is there.
  const tapped = useRef<() => void>(() => undefined);
  const mute = useRef<(muted: boolean) => void>(() => undefined);
  const hangUp = useRef<() => void>(() => undefined);
  const finishing = useRef<() => Promise<Finished>>(() =>
    Promise.reject(new Error("no talk yet")),
  );

  useEffect(() => {
    const id = crypto.randomUUID();
    const said: Said[] = [];
    // Numbers for the turns and their tips.
    let ids = 0;
    // Whether help is asked for what 小雅 last said, and the lines it was
    // asked for, which the feedback practises.
    // The clock of the ask that is out: one at a time.
    let stuck: number | undefined;
    const usedHelp: string[] = [];
    const settleHelp = () => {
      window.clearTimeout(stuck);
      stuck = undefined;
    };
    const noAnswer = () => {
      settleHelp();
      setHelp({ open: false, unanswered: true });
    };
    // Read through a function: it changes while something is awaited.
    let left = false;
    const gone = () => left;
    // Whether the start was sent, and whether the server has answered it.
    let asked = false;
    let booked = false;
    let finished = false;
    // Whether the screen shows the feedback, from which the finish can be sent
    // again, and whether one is on its way.
    let resends = false;
    let sending = false;
    // The talk as it is kept until its finish is answered.
    const talk = { id, at: 0, conversationId: null as string | null };
    const keep = () => setTalk(id, talk).catch(() => undefined);
    const forget = () => setTalk(id, null).catch(() => undefined);
    // As soon as the call has its id: a finish sent later names it.
    const named = async (conversationId: string) => {
      talk.conversationId = conversationId;
      await keep();
    };
    let release: () => void = () => undefined;
    let limit: number | undefined;
    let warning: number | undefined;
    let dialled: ReturnType<typeof startCall> | undefined;
    // The microphone, held from before the start until the call has its own, so
    // that the browser asks once and a refusal books no time.
    let microphone: MediaStream | undefined;
    const letGo = () => {
      microphone?.getTracks().forEach((track) => {
        track.stop();
      });
    };
    // Answers whether it was given, and says why where it was not.
    const listen = async () => {
      const media = navigator.mediaDevices as MediaDevices | undefined;
      if (!media) {
        setPhase("unsupported");
        return false;
      }
      // Said only where the answer does not come at once: with the permission
      // given already, the browser asks nothing.
      const asking = window.setTimeout(() => {
        setPhase("asking");
      }, AT_ONCE_MS);
      try {
        microphone = await media.getUserMedia({ audio: true });
        setPhase("connecting");
      } catch (error) {
        setPhase(refusal(error));
        return false;
      } finally {
        window.clearTimeout(asking);
      }
      return true;
    };
    // What the finish sends, once the call is over.
    let over: (body: Finish) => void = () => undefined;
    const body = new Promise<Finish>((resolve) => {
      over = resolve;
    });
    // Let go only once this screen sends nothing more: another tab that finds
    // the talk free finishes it with none of its words.
    const settled = (error?: unknown) => {
      sending = false;
      if (!error || !resends || gone()) release();
    };
    // The finish's answer. After a failure, asking sends it again.
    let sent: Promise<Finished> | undefined;
    const send = () => {
      if (!sent) {
        sending = true;
        sent = body.then((said) => finishTalk(talk, said));
        sent.then(
          () => {
            settled();
          },
          (error: unknown) => {
            sent = undefined;
            settled(error);
          },
        );
      }
      return sent;
    };
    finishing.current = send;
    const show = () => {
      setTurns([...said]);
    };
    // When the time booked runs out, once the call has connected.
    let timeUp = 0;
    // Of the two ends, the one that comes first is said.
    const silence = watchSilence(
      (endsAt) => {
        setQuiet(endsAt !== undefined && endsAt <= timeUp);
      },
      () => {
        toFeedback();
      },
    );
    tapped.current = silence.heard;
    // Once, and after the call is over: the server counts its length.
    const finish = async () => {
      if (finished) return;
      finished = true;
      settleHelp();
      silence.stop();
      window.clearTimeout(limit);
      window.clearTimeout(warning);
      const call = await dialled?.catch(() => undefined);
      await call?.hangUp();
      if (call && talk.conversationId === null) await named(call.id);
      over({
        conversationId: call?.id ?? null,
        ...(usedHelp.length > 0 && { signals: { usedHelp } }),
        turns: said.map(({ speaker, zh }) => ({
          speaker,
          zh,
          asrLowConfidence: false,
        })),
      });
      await send().catch(() => undefined);
    };
    const toFeedback = (as: "ended" | "lost" = "ended") => {
      resends = true;
      setPhase(as);
      void finish();
    };
    hangUp.current = toFeedback;
    const start = async () => {
      // Before the start: a file that cannot be fetched books no talking time.
      await loadSdk();
      // A server that sleeps is waited for first: the screen says so, nothing
      // is booked yet, and the talk does not begin behind the learner's back.
      if (!ready()) {
        if (!(await awake())) throw new NoAnswer();
        await inView();
      }
      // Also before it: the talks left open are finished. One that is slow
      // holds nothing up.
      if (!gone())
        await Promise.race([
          finishKept().catch(() => undefined),
          new Promise((waited) => setTimeout(waited, KEPT_WAIT_MS)),
        ]);
      if (gone() || !(await listen())) return;
      release = holdTalk(id);
      // Kept before the start is sent: a page that goes now has booked too.
      talk.at = Date.now();
      await keep();
      if (gone()) {
        await forget();
        release();
        return;
      }
      asked = true;
      setSession(id);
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
          if (!zh.trim()) return;
          // The learner has replied: what was offered is behind them.
          setUnsent(false);
          if (speaker === "user") {
            silence.heard();
            settleHelp();
            setHelp({ open: false });
          }
          if (said.length >= MOST_TURNS) return;
          said.push({ id: ++ids, speaker, zh: clean(zh) });
          show();
        },
        cut: (whole, heard) => {
          const at = said.findLastIndex(
            (turn) => turn.speaker === "agent" && turn.zh === clean(whole),
          );
          if (at < 0) return;
          const stood = said[at];
          if (heard.trim() && stood) said[at] = { ...stood, zh: clean(heard) };
          else said.splice(at, 1);
          show();
        },
        speaking: (now) => {
          setSpeaking(now);
          silence.hold("speaking", now);
        },
        voice: (heard) => {
          silence.hold("voice", heard);
        },
        link: (now) => {
          setLink(now);
          silence.hold("away", now !== "here");
          // After a full reconnect LiveKit does not say that a voice stopped.
          if (now !== "here") silence.hold("voice", false);
        },
        help: (found) => {
          // One that arrives after the reply is for nothing on the screen.
          if (stuck === undefined) return;
          settleHelp();
          setHelp(({ open }) => ({ open, found }));
        },
        // For what the learner said last.
        tip: (tip) => {
          const turn = said.findLast(({ speaker }) => speaker === "user");
          if (!turn) return;
          said[said.indexOf(turn)] = { ...turn, tip: { ...tip, id: ++ids } };
          show();
        },
        ended: (fault) => {
          // Lost or over, the talk ends in its feedback.
          if (!finished) toFeedback(fault ? "lost" : "ended");
        },
      });
      const call = await dialled;
      mute.current = call.mute;
      pick.current = (question) => {
        const sent = call.askStarter(question);
        setUnsent(!sent);
        if (!sent) return false;
        setTaken(true);
        // She goes on to another line: what was offered is behind.
        settleHelp();
        setHelp({ open: false });
        return true;
      };
      ask.current = () => {
        if (stuck !== undefined) return;
        // Set before the send: the answer may come from inside it.
        stuck = window.setTimeout(noAnswer, HELP_WAIT_MS);
        if (!call.askHelp()) {
          noAnswer();
          return;
        }
        const line = said.findLast(({ speaker }) => speaker === "agent");
        // As the server takes it: fifty lines of a hundred characters.
        const cut = Array.from(line?.zh ?? "")
          .slice(0, 100)
          .join("");
        if (cut && usedHelp.length < 50 && !usedHelp.includes(cut))
          usedHelp.push(cut);
      };
      // Left meanwhile, the finish does this.
      if (!finished) await named(call.id);
      setPhase((now) => (now === "connecting" ? "live" : now));
      // Over already: left, or ended while it connected.
      if (finished) return;
      timeUp = Date.now() + maxSeconds * 1000;
      silence.start();
      // At the time booked, counted from when it connected. The agent's own
      // limit is the second guard.
      limit = window.setTimeout(toFeedback, maxSeconds * 1000);
      warning = window.setTimeout(
        () => {
          setEnding(true);
        },
        maxSeconds * 1000 - ENDING_MS,
      );
    };
    const run = start().finally(letGo);
    run.catch((error: unknown) => {
      const code = error instanceof ApiError ? error.code : undefined;
      const full = code === "cap_reached";
      // Refused before any time was booked, as at the cap.
      const refused = full || code === "not_available";
      const mic =
        error instanceof DOMException && MIC_GONE.includes(error.name);
      setPhase(
        full ? "full" : refused ? "closed" : mic ? refusal(error) : "failed",
      );
      if (full) setResetsAt((error as ApiError).resetsAt);
      // A start with no answer may have booked the time all the same.
      if (asked && !refused) void finish();
      else void forget().then(release);
    });
    return () => {
      left = true;
      settleHelp();
      letGo();
      // With a finish on its way, its answer lets the talk go.
      if (finished && !sending) release();
      else if (booked) void finish();
    };
  }, [level, topicId, englishHelp]);

  return {
    phase,
    turns,
    speaking,
    muted,
    link,
    session,
    ending,
    quiet,
    resetsAt,
    // Ends the talk and leaves the screen on it.
    end: () => {
      hangUp.current();
    },
    feedback: () => finishing.current(),
    help,
    taken,
    unsent,
    // Answers whether it was sent.
    pickStarter: (question: string) => {
      tapped.current();
      return pick.current(question);
    },
    toggleHelp: () => {
      tapped.current();
      setHelp(({ found }) => ({ open: !help.open, found }));
      // Asked again only while nothing has come.
      if (!help.open && !help.found) ask.current();
    },
    toggleMute: () => {
      mute.current(!muted);
      setMuted(!muted);
    },
  };
}
