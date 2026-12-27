// The recording all three parts of HSK Speaking share
// (docs/test-me-speaking.md).

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "../../data/api";
import {
  show,
  answers,
  wait as waitSeconds,
  startFakes,
  stopFakes,
  type FakeMicrophone,
} from "./fake-microphone";
import {
  BITS_PER_SECOND,
  FULL_BYTES,
  SHORTEST_MS,
  TICK_MS,
  useRecording,
  type Heard,
  type Send,
} from "./useRecording";

let mic: FakeMicrophone;
beforeEach(() => {
  mic = startFakes();
});
afterEach(stopFakes);

const wait = (ms: number) => waitSeconds(ms / 1000);
const hook = (send: Send = answers()) =>
  renderHook(() => useRecording({ seconds: 90, send }));
type Hook = ReturnType<typeof hook>;
const run = async (what: () => unknown) => {
  await act(async () => {
    what();
    await Promise.resolve();
  });
};
const record = async (made: Hook, ms = 1000) => {
  await run(made.result.current.record);
  await wait(ms);
};
const stop = async (made: Hook) => {
  await run(made.result.current.stop);
};

test("record() asks for the microphone by itself, mono", async () => {
  const made = hook();
  await record(made);
  expect(mic.asked).toEqual([{ audio: { channelCount: 1 } }]);
  expect(mic.options.audioBitsPerSecond).toBe(BITS_PER_SECOND);
  expect(BITS_PER_SECOND).toBe(32_000);
  expect(made.result.current.state.phase).toBe("recording");
  expect(made.result.current.level).toBe(1);
});

test("stopping leaves no microphone, context or timer behind", async () => {
  const made = hook();
  await record(made);
  const first = mic.recorder;
  await run(made.result.current.record);
  expect(mic.recorder).toBe(first);
  await stop(made);
  expect([mic.open, mic.contexts, vi.getTimerCount()]).toEqual([0, 0, 0]);
  expect(made.result.current.level).toBe(0);
});

test("asked twice while the question is open, it asks once", async () => {
  mic.waits = true;
  const made = hook();
  await run(made.result.current.prepare);
  await run(made.result.current.record);
  expect(mic.asked).toHaveLength(1);
  expect(made.result.current.state.phase).toBe("asking");
});

test.each(["reset", "unmount", "hidden"])(
  "an answer to the question after %s opens nothing",
  async (how) => {
    mic.waits = true;
    const made = hook();
    await run(made.result.current.record);
    if (how === "reset") await run(made.result.current.reset);
    else if (how === "unmount") made.unmount();
    else show("hidden");
    await mic.answer();
    expect([mic.open, mic.contexts]).toEqual([0, 0]);
    if (how === "reset") expect(made.result.current.state.phase).toBe("idle");
    if (how === "hidden")
      expect(made.result.current.state).toMatchObject({ trouble: "hidden" });
  },
);

test("a refusal that comes after reset says nothing", async () => {
  mic.waits = true;
  mic.refusal = "NotAllowedError";
  const made = hook();
  await run(made.result.current.record);
  await run(made.result.current.reset);
  await mic.answer();
  expect(made.result.current.state.phase).toBe("idle");
});

test.each([
  ["NotAllowedError", "denied"],
  ["SecurityError", "denied"],
  ["NotFoundError", "none"],
  ["NotReadableError", "busy"],
  ["AbortError", "busy"],
])("%s is told as %s", async (name, trouble) => {
  mic.refusal = name;
  const made = hook();
  await record(made);
  expect(made.result.current.state).toMatchObject({ trouble, kept: false });
  expect(mic.contexts).toBe(0);
});

test("a browser with no recorder says that, not that there is none", async () => {
  vi.stubGlobal("MediaRecorder", undefined);
  const made = hook();
  await record(made);
  expect(made.result.current.state).toMatchObject({ trouble: "unsupported" });
});

test("the sound is let go once its text is back", async () => {
  const send = answers();
  const made = hook(send);
  await record(made);
  await stop(made);
  await run(made.result.current.resend);
  expect(send).toHaveBeenCalledOnce();
});

test("the sound is let go at the day's limit", async () => {
  const send = answers().mockRejectedValue(
    new ApiError("cap_reached", "2026-12-28T00:00:00Z"),
  );
  const made = hook(send);
  await record(made);
  await stop(made);
  expect(made.result.current.state).toMatchObject({
    trouble: "cap",
    kept: false,
    resetsAt: "2026-12-28T00:00:00Z",
  });
  await run(made.result.current.resend);
  expect(send).toHaveBeenCalledOnce();
});

test.each(["answer", "failure"])(
  "after reset, a late %s changes nothing and the sending is stopped",
  async (which) => {
    let resolve: (heard: Heard) => void = () => undefined;
    let reject: (error: Error) => void = () => undefined;
    const send = vi.fn<Send>(
      () =>
        new Promise((yes, no) => {
          resolve = yes;
          reject = no;
        }),
    );
    const made = hook(send);
    await record(made);
    await stop(made);
    await run(made.result.current.reset);
    expect(send.mock.lastCall?.[1].aborted).toBe(true);
    await run(() => {
      if (which === "answer") resolve({ text: "好", uncertain: [] });
      else reject(new Error("late"));
    });
    expect(made.result.current.state.phase).toBe("idle");
    await run(made.result.current.resend);
    expect(send).toHaveBeenCalledOnce();
  },
);

test("leaving stops the sending", async () => {
  const send = vi.fn<Send>(() => new Promise(() => undefined));
  const made = hook(send);
  await record(made);
  await stop(made);
  made.unmount();
  expect(send.mock.lastCall?.[1].aborted).toBe(true);
});

test("reset in the middle of a recording sends nothing", async () => {
  const send = answers();
  const made = hook(send);
  await record(made);
  await run(made.result.current.reset);
  expect(mic.recorder?.state).toBe("inactive");
  expect([mic.open, vi.getTimerCount()]).toEqual([0, 0]);
  expect(send).not.toHaveBeenCalled();
});

test("a page that slept ends the recording at the time it showed", async () => {
  const send = answers();
  const made = hook(send);
  await record(made);
  vi.setSystemTime(Date.now() + 100_000);
  await wait(TICK_MS);
  expect(send).toHaveBeenCalledOnce();
});

test.each([
  ["the app is left", "hidden"],
  ["the microphone is taken away", "lost"],
  ["the microphone goes without a word", "lost"],
  ["the recorder fails", "lost"],
  ["the recording grows too big", "full"],
])("when %s, the answer is kept and nothing sent", async (what, trouble) => {
  const send = answers();
  const made = hook(send);
  await record(made);
  if (what === "the app is left") show("hidden");
  else if (what === "the microphone is taken away") mic.take();
  else if (what === "the microphone goes without a word") {
    mic.take(false);
    await stop(made);
  } else if (what === "the recorder fails")
    await run(() => mic.recorder?.onerror?.());
  else {
    await run(() => mic.recorder?.early(FULL_BYTES - 1));
    expect(made.result.current.state.phase).toBe("recording");
    await run(() => mic.recorder?.early(1));
  }
  expect(made.result.current.state).toMatchObject({ trouble, kept: true });
  expect(mic.open).toBe(0);
  expect(send).not.toHaveBeenCalled();
  await run(made.result.current.resend);
  expect(send).toHaveBeenCalledOnce();
  expect(made.result.current.state.phase).toBe("done");
});

test("an interruption does not mark the recording after it", async () => {
  const send = answers();
  const made = hook(send);
  await record(made);
  show("hidden");
  show("visible");
  await record(made);
  await stop(made);
  expect(send).toHaveBeenCalledOnce();
  expect(made.result.current.state.phase).toBe("done");
});

test("under half a second there is no answer", async () => {
  const send = answers();
  const made = hook(send);
  await record(made, SHORTEST_MS - 1);
  await stop(made);
  expect(made.result.current.state).toMatchObject({
    trouble: "empty",
    kept: false,
  });
  expect(send).not.toHaveBeenCalled();
});

test("a kept answer stays until a new recording starts", async () => {
  mic.loudness = 0.001;
  const send = answers();
  const made = hook(send);
  await record(made);
  await stop(made);
  mic.refusal = "NotAllowedError";
  await record(made);
  expect(made.result.current.state).toMatchObject({
    trouble: "denied",
    kept: true,
  });
  mic.refusal = null;
  await record(made);
  await run(made.result.current.resend);
  expect(send).not.toHaveBeenCalled();
});

test.each(["a recorder that will not start", "a dead stream"])(
  "%s is let go, and the next try asks again",
  async (what) => {
    const made = hook();
    await run(made.result.current.prepare);
    if (what === "a dead stream") mic.take(false);
    else mic.broken = true;
    await record(made);
    expect(made.result.current.state).toMatchObject({ trouble: "lost" });
    expect([mic.open, mic.contexts]).toEqual([0, 0]);
    mic.broken = false;
    await record(made);
    expect(made.result.current.state.phase).toBe("recording");
    expect(mic.asked).toHaveLength(2);
  },
);

test("an open microphone is let go when the app is left", async () => {
  const made = hook();
  await run(made.result.current.prepare);
  show("visible");
  expect(mic.open).toBe(1);
  show("hidden");
  expect(mic.open).toBe(0);
  expect(made.result.current.state.phase).toBe("idle");
});
