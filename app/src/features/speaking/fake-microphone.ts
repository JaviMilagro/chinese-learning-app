// jsdom has no microphone. This stands in for it, its recorder and its level.
// Used by tests only.

import { act } from "@testing-library/react";
import { vi } from "vitest";

export function fakeMicrophone() {
  const mic = {
    asked: [] as MediaStreamConstraints[],
    // Tracks not yet stopped.
    open: 0,
    // The error the browser answers with, by name.
    refusal: null as string | null,
    // While true, the question stays unanswered until answer().
    waits: false,
    answer: () => Promise.resolve(),
    loudness: 0.2,
    bytes: 100,
    state: "running" as "running" | "suspended",
    // Contexts not yet closed.
    contexts: 0,
    broken: false,
    recorder: null as FakeRecorder | null,
    options: {} as MediaRecorderOptions,
    // The device is taken away, with or without the browser saying so.
    take(said = true) {
      act(() => {
        for (const track of tracks) {
          track.readyState = "ended";
          if (said) track.dispatchEvent(new Event("ended"));
        }
      });
    },
  };

  class Track extends EventTarget {
    readyState = "live";
    stopped = false;
    stop() {
      if (!this.stopped) mic.open--;
      this.stopped = true;
    }
  }
  let tracks: Track[] = [];

  class FakeRecorder {
    static isTypeSupported = (type: string) => type === "audio/webm";
    state = "inactive";
    mimeType: string;
    ondataavailable: ((event: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(_: unknown, options: MediaRecorderOptions) {
      mic.options = options;
      this.mimeType = options.mimeType ?? "";
    }
    start() {
      if (mic.broken) throw new DOMException("", "NotSupportedError");
      this.state = "recording";
      mic.recorder = this;
    }
    piece(bytes: number) {
      this.ondataavailable?.({ data: new Blob(["x".repeat(bytes)]) });
    }
    stop() {
      this.state = "inactive";
      this.piece(mic.bytes);
      this.onstop?.();
    }
  }

  class FakeContext {
    constructor() {
      mic.contexts++;
    }
    get state() {
      return mic.state;
    }
    resume = () => Promise.resolve();
    close = () => {
      mic.contexts--;
      return Promise.resolve();
    };
    createMediaStreamSource = () => ({ connect: () => undefined });
    createAnalyser = () => ({
      fftSize: 4,
      getFloatTimeDomainData: (samples: Float32Array) => {
        samples.fill(mic.loudness);
      },
    });
  }

  const getUserMedia = (constraints: MediaStreamConstraints) => {
    mic.asked.push(constraints);
    const reply = () => {
      if (mic.refusal) return Promise.reject(new DOMException("", mic.refusal));
      mic.open++;
      const track = new Track();
      tracks = [track];
      return Promise.resolve({ getTracks: () => [track] });
    };
    if (!mic.waits) return reply();
    return new Promise((resolve, reject) => {
      mic.answer = () =>
        act(async () => {
          await reply().then(resolve, reject);
        });
    });
  };

  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("AudioContext", FakeContext);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  return mic;
}

// The app goes to the background, or comes back.
export function show(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

export function removeFakeMicrophone() {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "mediaDevices");
  Reflect.deleteProperty(document, "visibilityState");
}
