// The recording of one answer, for all three parts of HSK Speaking
// (docs/test-me-speaking.md): the microphone, the time window, the level, and
// the sending that turns it into text.
//
// The microphone is open only from the moment before it is needed until the
// recording ends. The audio is held in memory only, and let go as soon as its
// text is back (docs/contracts/api.md, rule 6).

import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { ApiError } from "../../data/api";
import { HeldContext } from "./steps";

export interface Heard {
  text: string;
  // The words the recognition was not sure of.
  uncertain: string[];
}

// Turns a recording into text. It rejects when the recording could not be sent,
// and is told when nobody waits for the answer any more.
export type Send = (audio: Blob, signal: AbortSignal) => Promise<Heard>;

export type Trouble =
  // No recording to keep: nothing was recorded, or no words came back.
  | "empty"
  // Not sent without a tap: barely audible, or ended before the learner did.
  | "quiet"
  | "full"
  | "hidden"
  // Ended while the learner was being asked whether to leave.
  | "held"
  | "lost"
  // Not sent though asked: and why, where the learner can do something.
  | "unsent"
  | "offline"
  | "signedOut"
  // No more can be sent today.
  | "cap"
  // There is no microphone to record with.
  | "denied"
  | "none"
  | "busy"
  | "unsupported";

export type Recording =
  | { phase: "idle" }
  // The browser is being asked for the microphone.
  | { phase: "asking" }
  // The microphone is open, waiting for record().
  | { phase: "ready" }
  | { phase: "recording"; deadline: number }
  | { phase: "sending" }
  | { phase: "done"; heard: Heard }
  | {
      phase: "trouble";
      trouble: Trouble;
      // An answer is held that resend() can send.
      kept: boolean;
      resetsAt?: string | undefined;
    };

// A tenth of a second of an answer louder than this is speech: 1 is the loudest
// a microphone gives. An answer with none is too quiet.
const QUIET_LEVEL = 0.01;
// How often the level is measured and the time looked at, in ms. One measure
// covers about the last 43 ms.
export const TICK_MS = 100;
// A recording shorter than this holds no answer.
export const SHORTEST_MS = 500;
// Plenty for speech: 90 s are about 360,000 bytes.
export const BITS_PER_SECOND = 32_000;
// A recorder may not keep to that rate. It is stopped here, with room for what
// is still to come before the server's 1,000,000 (docs/contracts/api.md).
export const FULL_BYTES = 900_000;
// What a browser can record that the server takes.
const TYPES = ["audio/webm", "audio/mp4", "audio/ogg"];

const IDLE: Recording = { phase: "idle" };

const refusal = (error: unknown): Trouble => {
  const name = (error as DOMException).name;
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  return name === "NotReadableError" || name === "AbortError" ? "busy" : "none";
};

const live = (stream: MediaStream) =>
  stream.getTracks().some((track) => track.readyState !== "ended");

export function useRecording({
  seconds,
  send,
}: {
  seconds: number;
  send: Send;
}) {
  const [state, setState] = useState<Recording>(IDLE);
  // From 0 to 1, for the learner to see that they are heard.
  const [level, setLevel] = useState(0);
  const stream = useRef<MediaStream | null>(null);
  const context = useRef<AudioContext | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const ticking = useRef<number | undefined>(undefined);
  const asking = useRef<Promise<boolean> | null>(null);
  const sending = useRef<AbortController | null>(null);
  // Why the recording under way was ended, if not by the learner or the clock.
  const cut = useRef<Trouble | null>(null);
  // The answer not yet turned into text.
  const kept = useRef<Blob | null>(null);
  // Raised when what is under way no longer counts.
  const run = useRef(0);
  const latest = useRef(send);
  const held = useContext(HeldContext);
  const behind = useRef(held);
  useLayoutEffect(() => {
    latest.current = send;
    behind.current = held;
  });

  // Lets the microphone go, so that the phone stops showing it in use.
  const close = useCallback(() => {
    clearInterval(ticking.current);
    stream.current?.getTracks().forEach((track) => {
      track.stop();
    });
    stream.current = null;
    void context.current?.close();
    context.current = null;
    recorder.current = null;
    setLevel(0);
  }, []);

  const fail = useCallback((trouble: Trouble, resetsAt?: string) => {
    setState({
      phase: "trouble",
      trouble,
      kept: kept.current !== null,
      resetsAt,
    });
  }, []);

  // Ends the recording under way; what it holds is kept, not sent.
  const interrupt = useCallback((why: Trouble) => {
    if (recorder.current?.state !== "recording") return;
    cut.current ??= why;
    recorder.current.stop();
  }, []);

  // Drops everything: the recording under way, the one kept, and the sending.
  const reset = useCallback(() => {
    run.current++;
    asking.current = null;
    sending.current?.abort();
    const under = recorder.current;
    if (under) {
      under.onstop = under.ondataavailable = under.onerror = null;
      if (under.state !== "inactive") under.stop();
    }
    close();
    kept.current = null;
    setState(IDLE);
  }, [close]);

  useEffect(() => reset, [reset]);

  // Lets the microphone go when it is not about to be used after all.
  const release = useCallback(() => {
    if (recorder.current || !stream.current) return;
    close();
    setState(IDLE);
  }, [close]);

  // In the background nothing is recorded, and the microphone is not held.
  useEffect(() => {
    const hidden = () => {
      if (document.visibilityState !== "hidden") return;
      interrupt("hidden");
      release();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [interrupt, release]);

  const ask = useCallback(async (): Promise<boolean> => {
    const media = (navigator as Partial<Navigator>).mediaDevices;
    if (!media || typeof MediaRecorder === "undefined") {
      fail("unsupported");
      return false;
    }
    const at = run.current;
    setState({ phase: "asking" });
    // Made in the tap, or the browser keeps it silent. Without one there is no
    // level, and nothing is judged too quiet.
    if (typeof AudioContext !== "undefined") {
      context.current ??= new AudioContext();
      void context.current.resume();
    }
    let got: MediaStream;
    try {
      got = await media.getUserMedia({ audio: { channelCount: 1 } });
    } catch (error) {
      if (at === run.current) {
        close();
        fail(refusal(error));
      }
      return false;
    }
    // Left meanwhile, or answered when the app was no longer in front.
    if (at !== run.current || document.visibilityState === "hidden") {
      got.getTracks().forEach((track) => {
        track.stop();
      });
      if (at === run.current) {
        close();
        fail("hidden");
      }
      return false;
    }
    stream.current = got;
    got.getTracks().forEach((track) => {
      // Not raised by our own stop(): the device was taken away.
      track.addEventListener("ended", () => {
        if (stream.current !== got) return;
        if (recorder.current) interrupt("lost");
        else {
          close();
          fail("lost");
        }
      });
    });
    setState({ phase: "ready" });
    return true;
  }, [close, fail, interrupt]);

  // Asks for the microphone, and says whether it is open. To be called from a
  // tap, before the sound whose end starts the recording, so that no first
  // syllable is lost. While it is being asked for, asking again does nothing.
  const prepare = useCallback((): Promise<boolean> => {
    if (stream.current) return Promise.resolve(true);
    if (asking.current) return Promise.resolve(false);
    const asked = ask().finally(() => {
      if (asking.current === asked) asking.current = null;
    });
    asking.current = asked;
    return asked;
  }, [ask]);

  const deliver = useCallback(
    (audio: Blob) => {
      const at = run.current;
      const controller = new AbortController();
      sending.current = controller;
      kept.current = audio;
      setState({ phase: "sending" });
      latest.current(audio, controller.signal).then(
        (heard) => {
          if (at !== run.current || controller.signal.aborted) return;
          kept.current = null;
          if (heard.text) setState({ phase: "done", heard });
          else fail("empty");
        },
        (error: unknown) => {
          if (at !== run.current || controller.signal.aborted) return;
          const code = error instanceof ApiError ? error.code : null;
          if (error instanceof ApiError && code === "cap_reached") {
            kept.current = null;
            fail("cap", error.resetsAt);
          } else if (code === "not_signed_in") fail("signedOut");
          else fail(navigator.onLine ? "unsent" : "offline");
        },
      );
    },
    [fail],
  );

  // Gives up on the sending under way: the answer is still held.
  const cancel = useCallback(() => {
    sending.current?.abort();
    fail("unsent");
  }, [fail]);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(() => {
    const media = stream.current;
    if (!media || recorder.current) return;
    const lost = () => {
      close();
      fail("lost");
    };
    if (!live(media)) {
      lost();
      return;
    }
    const type = TYPES.find((one) => MediaRecorder.isTypeSupported(one));
    const parts: Blob[] = [];
    let made: MediaRecorder;
    try {
      made = new MediaRecorder(media, {
        audioBitsPerSecond: BITS_PER_SECOND,
        ...(type && { mimeType: type }),
      });
      // In pieces of a second, so that its size is known while it records.
      made.start(1000);
    } catch {
      lost();
      return;
    }
    // Only now does the new answer take the place of the one kept.
    kept.current = null;
    cut.current = null;
    recorder.current = made;

    const began = Date.now();
    const deadline = began + seconds * 1000;
    let size = 0;
    let loudest = 0;
    let measured = false;
    const sound = context.current;
    const analyser = sound?.createAnalyser();
    if (sound && analyser)
      sound.createMediaStreamSource(media).connect(analyser);
    const samples = new Float32Array(analyser?.fftSize ?? 0);
    ticking.current = window.setInterval(() => {
      // The one deadline the learner sees ends it, however long the page slept.
      if (Date.now() >= deadline) stop();
      if (!analyser || sound?.state !== "running") return;
      analyser.getFloatTimeDomainData(samples);
      const now = Math.sqrt(
        samples.reduce((sum, one) => sum + one * one, 0) / samples.length,
      );
      measured = true;
      loudest = Math.max(loudest, now);
      // Speech sits far below the loudest a microphone gives.
      setLevel(Math.min(1, now * 6));
    }, TICK_MS);

    made.ondataavailable = (event) => {
      parts.push(event.data);
      size += event.data.size;
      if (size >= FULL_BYTES) interrupt("full");
    };
    made.onerror = () => {
      interrupt("lost");
    };
    made.onstop = () => {
      // A recorder stops by itself when its microphone goes.
      const why =
        cut.current ?? (!live(media) ? "lost" : behind.current ? "held" : null);
      const audio = new Blob(parts, { type: made.mimeType });
      close();
      if (audio.size === 0 || Date.now() - began < SHORTEST_MS)
        fail(why ?? "empty");
      else if (why || (measured && loudest < QUIET_LEVEL)) {
        kept.current = audio;
        fail(why ?? "quiet");
      } else deliver(audio);
    };
    setState({ phase: "recording", deadline });
  }, [seconds, close, fail, stop, interrupt, deliver]);

  // Records for `seconds`, or until stop(), asking for the microphone first if
  // it is not open.
  const record = useCallback(() => {
    if (stream.current) start();
    else
      void prepare().then((open) => {
        if (open) start();
      });
  }, [start, prepare]);

  // Sends what was kept.
  const resend = useCallback(() => {
    if (!kept.current) return;
    close();
    deliver(kept.current);
  }, [close, deliver]);

  return {
    state,
    level,
    prepare,
    record,
    stop,
    resend,
    cancel,
    release,
    reset,
  };
}
