// The recording of one answer, for all three parts of HSK Speaking
// (docs/test-me-speaking.md): the microphone, the time window, the level, and
// the sending that turns it into text.
//
// The audio is held in memory only, and let go as soon as its text is back
// (docs/contracts/api.md, rule 6).

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { ApiError } from "../../data/api";

export interface Heard {
  text: string;
  // The words the recognition was not sure of.
  uncertain: string[];
}

// Turns a recording into text. It rejects when the recording could not be sent.
export type Send = (audio: Blob) => Promise<Heard>;

// "empty": nothing was recorded, or no words were heard. "quiet": it was not
// sent, but it still can be. "unsent": it is kept, to be sent again. "cap": no
// more can be sent today.
export type Trouble = "empty" | "quiet" | "unsent" | "cap";

export type Recording =
  | { phase: "idle" }
  | { phase: "recording"; deadline: number }
  | { phase: "sending" }
  | { phase: "done"; heard: Heard }
  | { phase: "trouble"; trouble: Trouble };

// "denied": the learner or the browser does not allow it. "none": there is no
// microphone to be had. "gone": the screen was left while it was asked for.
export type Opened = "open" | "denied" | "none" | "gone";

// The loudest tenth of a second of an answer under this is too quiet to be
// speech: 1 is the loudest a microphone gives.
const QUIET_LEVEL = 0.01;
// How often the level is measured, in ms.
export const LEVEL_MS = 100;
// Plenty for speech, and 90 s of it stays well under what the server takes.
const BITS_PER_SECOND = 32_000;
// What a browser can record that the server takes (docs/contracts/api.md).
const TYPES = ["audio/webm", "audio/mp4", "audio/ogg"];

const IDLE: Recording = { phase: "idle" };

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
  const timers = useRef<{ end?: number; level?: number }>({});
  // The answer not yet turned into text.
  const kept = useRef<Blob | null>(null);
  // Raised when what is under way no longer counts.
  const run = useRef(0);
  const latest = useRef(send);
  useLayoutEffect(() => {
    latest.current = send;
  });

  // Lets the microphone go, so that the phone stops showing it in use.
  const close = useCallback(() => {
    clearTimeout(timers.current.end);
    clearInterval(timers.current.level);
    stream.current?.getTracks().forEach((track) => {
      track.stop();
    });
    stream.current = null;
    void context.current?.close();
    context.current = null;
    recorder.current = null;
    setLevel(0);
  }, []);

  const reset = useCallback(() => {
    run.current++;
    const under = recorder.current;
    if (under) {
      under.onstop = under.ondataavailable = null;
      if (under.state !== "inactive") under.stop();
    }
    close();
    kept.current = null;
    setState(IDLE);
  }, [close]);

  useEffect(() => reset, [reset]);

  // Asks for the microphone. To be called from a tap, before the sound whose
  // end starts the recording, so that no first syllable is lost.
  const open = useCallback(async (): Promise<Opened> => {
    if (stream.current) return "open";
    const at = run.current;
    const media = (navigator as Partial<Navigator>).mediaDevices;
    if (!media || typeof MediaRecorder === "undefined") return "none";
    // Made in the tap, or the browser keeps it silent. Without one there is no
    // level, and nothing is judged too quiet.
    if (!context.current && typeof AudioContext !== "undefined")
      context.current = new AudioContext();
    void context.current?.resume();
    let got: MediaStream;
    try {
      got = await media.getUserMedia({ audio: true });
    } catch (error) {
      const name = (error as DOMException).name;
      return name === "NotAllowedError" || name === "SecurityError"
        ? "denied"
        : "none";
    }
    // Left meanwhile, or asked twice: another call may have filled it in.
    const taken = stream.current as MediaStream | null;
    if (at !== run.current || taken) {
      got.getTracks().forEach((track) => {
        track.stop();
      });
      return at === run.current ? "open" : "gone";
    }
    stream.current = got;
    return "open";
  }, []);

  const deliver = useCallback((audio: Blob) => {
    const at = run.current;
    kept.current = audio;
    setState({ phase: "sending" });
    latest.current(audio).then(
      (heard) => {
        if (at !== run.current) return;
        kept.current = null;
        setState(
          heard.text
            ? { phase: "done", heard }
            : { phase: "trouble", trouble: "empty" },
        );
      },
      (error: unknown) => {
        if (at !== run.current) return;
        const capped =
          error instanceof ApiError && error.code === "cap_reached";
        if (capped) kept.current = null;
        setState({ phase: "trouble", trouble: capped ? "cap" : "unsent" });
      },
    );
  }, []);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  // Records for `seconds`, or until stop(). The microphone must be open.
  const record = useCallback(() => {
    const media = stream.current;
    if (!media || recorder.current) return;
    const type = TYPES.find((one) => MediaRecorder.isTypeSupported(one));
    const made = new MediaRecorder(media, {
      audioBitsPerSecond: BITS_PER_SECOND,
      ...(type && { mimeType: type }),
    });
    const parts: Blob[] = [];
    let loudest = 0;
    let measured = false;
    const sound = context.current;
    if (sound) {
      const analyser = sound.createAnalyser();
      sound.createMediaStreamSource(media).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      timers.current.level = window.setInterval(() => {
        if (sound.state !== "running") return;
        analyser.getFloatTimeDomainData(samples);
        const now = Math.sqrt(
          samples.reduce((sum, one) => sum + one * one, 0) / samples.length,
        );
        measured = true;
        loudest = Math.max(loudest, now);
        // Speech sits far below the loudest a microphone gives.
        setLevel(Math.min(1, now * 6));
      }, LEVEL_MS);
    }
    made.ondataavailable = (event) => {
      parts.push(event.data);
    };
    made.onstop = () => {
      const audio = new Blob(parts, { type: made.mimeType });
      close();
      if (audio.size === 0) setState({ phase: "trouble", trouble: "empty" });
      else if (measured && loudest < QUIET_LEVEL) {
        kept.current = audio;
        setState({ phase: "trouble", trouble: "quiet" });
      } else deliver(audio);
    };
    recorder.current = made;
    made.start();
    timers.current.end = window.setTimeout(stop, seconds * 1000);
    setState({ phase: "recording", deadline: Date.now() + seconds * 1000 });
  }, [seconds, close, deliver, stop]);

  // Sends what was kept: after a failure, or though it was quiet.
  const resend = useCallback(() => {
    if (kept.current) deliver(kept.current);
  }, [deliver]);

  return { state, level, open, record, stop, resend, reset };
}
