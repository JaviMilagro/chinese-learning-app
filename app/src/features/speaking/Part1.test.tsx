// Part 1 of HSK Speaking and the recording all three parts share
// (docs/test-me-speaking.md).

import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "../../data/api";
import { button, fakeMedia, tap } from "../../lib/test-media";
import { Part1, REPEAT_SECONDS, type Answer } from "./Part1";
import { LEVEL_MS, type Heard, type Send } from "./useRecording";

const ITEMS = [
  { id: "set/S1/1", audio: "rep1.mp4" },
  { id: "set/S1/2", audio: "rep2.mp4" },
];

// jsdom has no microphone. These stand in for it, its recorder and its level.
let microphone: {
  asked: number;
  open: number;
  refusal: string | null;
  loudness: number;
  bytes: number;
  context: "running" | "suspended";
};

class FakeRecorder {
  static isTypeSupported = (type: string) => type === "audio/webm";
  state = "inactive";
  mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(_: unknown, options: { mimeType?: string }) {
    this.mimeType = options.mimeType ?? "";
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({
      data: new Blob(["x".repeat(microphone.bytes)]),
    });
    this.onstop?.();
  }
}

class FakeContext {
  get state() {
    return microphone.context;
  }
  resume = () => Promise.resolve();
  close = () => Promise.resolve();
  createMediaStreamSource = () => ({ connect: () => undefined });
  createAnalyser = () => ({
    fftSize: 4,
    getFloatTimeDomainData: (samples: Float32Array) => {
      samples.fill(microphone.loudness);
    },
  });
}

const getUserMedia = () => {
  microphone.asked++;
  if (microphone.refusal)
    return Promise.reject(new DOMException("", microphone.refusal));
  microphone.open++;
  const track = {
    stop: () => {
      microphone.open--;
    },
  };
  return Promise.resolve({ getTracks: () => [track] });
};

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  vi.useFakeTimers();
  media = fakeMedia();
  microphone = {
    asked: 0,
    open: 0,
    refusal: null,
    loudness: 0.2,
    bytes: 100,
    context: "running",
  };
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("AudioContext", FakeContext);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "mediaDevices");
});

const wait = async (seconds: number) => {
  await act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
};
const heard = (text: string): Heard => ({ text, uncertain: [] });
const answers = (text = "你好") => vi.fn<Send>().mockResolvedValue(heard(text));

const show = (send: Send = answers()) => {
  const done = vi.fn<(all: Answer[]) => void>();
  const screenIs = render(
    <Part1 items={ITEMS} send={send} onDone={done} onBack={() => undefined} />,
  );
  return { done, ...screenIs };
};
// The clock has a status of its own.
const status = () => document.querySelector("p[role=status]")?.textContent;
// Plays the sentence to its end, so that the answer is being recorded.
const listen = async () => {
  await tap("Play sentence");
  media.end();
  await wait(0);
};
const say = async (seconds = 1) => {
  await wait(seconds);
  await tap("Done");
};

test("each sentence is heard once, said again, and sent as text", async () => {
  const send = answers();
  const { done } = show(send);
  expect(screen.queryByText("1 of 2")).not.toBeNull();

  await tap("Play sentence");
  // Open before the sentence ends, so that no first syllable is lost.
  expect(microphone.open).toBe(1);
  expect(status()).toBe("Listen");
  expect(send).not.toHaveBeenCalled();
  media.end();
  await wait(0);
  expect(status()).toBe("Recording");
  await wait(LEVEL_MS / 1000);
  expect(screen.getByRole("meter").getAttribute("value")).toBe("1");

  await say();
  expect(status()).toBe("Saved");
  expect(microphone.open).toBe(0);
  expect(send.mock.lastCall?.[0]).toMatchObject({
    size: 100,
    type: "audio/webm",
  });
  expect(document.activeElement).toBe(button("Next sentence"));
  await tap("Next sentence");

  expect(screen.queryByText("2 of 2")).not.toBeNull();
  await listen();
  await say();
  await tap("Finish part 1");
  expect(done).toHaveBeenCalledExactlyOnceWith([
    { itemId: "set/S1/1", text: "你好", uncertain: [] },
    { itemId: "set/S1/2", text: "你好", uncertain: [] },
  ]);
  expect(media.played).toEqual(["rep1.mp4", "rep2.mp4"]);
});

test("the recording stops by itself after ten seconds", async () => {
  const send = answers();
  show(send);
  await listen();
  await wait(REPEAT_SECONDS - 0.1);
  expect(send).not.toHaveBeenCalled();
  await wait(0.1);
  expect(send).toHaveBeenCalledOnce();
});

test.each([
  ["nothing was recorded", { bytes: 0 }],
  ["no words came back", {}],
])("says it when %s, and records again", async (_, change) => {
  Object.assign(microphone, change);
  const send = answers("");
  show(send);
  await listen();
  await say();
  expect(screen.queryByText("We heard nothing.")).not.toBeNull();
  microphone.bytes = 100;
  send.mockResolvedValue(heard("好"));
  await tap("Record again");
  // The sentence is not heard again.
  expect(status()).toBe("Recording");
  expect(media.played).toHaveLength(1);
  await say();
  expect(status()).toBe("Saved");
});

test("a very quiet answer is kept, to be sent all the same", async () => {
  microphone.loudness = 0.001;
  const send = answers();
  show(send);
  await listen();
  await say();
  expect(screen.queryByText("That was very quiet.")).not.toBeNull();
  expect(send).not.toHaveBeenCalled();
  await tap("Send it anyway");
  expect(send).toHaveBeenCalledOnce();
  expect(status()).toBe("Saved");
});

test("nothing is judged quiet when the level cannot be measured", async () => {
  microphone.context = "suspended";
  microphone.loudness = 0;
  const send = answers();
  show(send);
  await listen();
  await say();
  expect(send).toHaveBeenCalledOnce();
});

test("a recording that was not sent can be sent again", async () => {
  const send = answers().mockRejectedValueOnce(new Error("offline"));
  show(send);
  await listen();
  await say();
  expect(screen.queryByText("Your answer was not sent.")).not.toBeNull();
  await tap("Send again");
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[1]?.[0]).toBe(send.mock.calls[0]?.[0]);
  expect(status()).toBe("Saved");
});

test("at the day's limit, the sentence can only be skipped", async () => {
  const send = answers().mockRejectedValue(new ApiError("cap_reached"));
  const { done } = show(send);
  await listen();
  await say();
  expect(
    screen.queryByText("Today's limit for recordings is used up."),
  ).not.toBeNull();
  expect(screen.queryByRole("button", { name: /again/ })).toBeNull();
  await tap("Skip this sentence");
  await listen();
  await say();
  await tap("Skip this sentence");
  expect(done).toHaveBeenCalledExactlyOnceWith([]);
});

test.each([
  ["NotAllowedError", "Microphone access is off."],
  ["NotFoundError", "No microphone was found."],
])("with %s nothing plays until it is put right", async (name, said) => {
  microphone.refusal = name;
  show();
  await tap("Play sentence");
  expect(screen.queryByText(said, { exact: false })).not.toBeNull();
  expect(media.played).toEqual([]);
  microphone.refusal = null;
  await tap("Play sentence");
  expect(screen.queryByText(said, { exact: false })).toBeNull();
  expect(status()).toBe("Listen");
});

test("a microphone refused when recording again can be asked again", async () => {
  show(answers(""));
  await listen();
  await say();
  microphone.refusal = "NotAllowedError";
  await tap("Record again");
  microphone.refusal = null;
  await tap("Try again");
  expect(status()).toBe("Recording");
});

test("a browser that cannot record says so", async () => {
  vi.stubGlobal("MediaRecorder", undefined);
  show();
  await tap("Play sentence");
  expect(
    screen.queryByText("No microphone was found.", { exact: false }),
  ).not.toBeNull();
});

test("leaving lets the microphone go and sends nothing", async () => {
  const send = answers();
  const { unmount } = show(send);
  await listen();
  unmount();
  await wait(REPEAT_SECONDS);
  expect(microphone.open).toBe(0);
  expect(send).not.toHaveBeenCalled();
});
