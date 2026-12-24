// @vitest-environment node
// Node has the Web Locks and BroadcastChannel that jsdom lacks.
import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  FIRST_RETRY_MS,
  SEND_TIMEOUT_MS,
  openOutbox,
  type Answer,
  type Send,
  type Write,
} from "./outbox";

const network = new EventTarget();
let user = 0;
let userId = "";
const opened: Awaited<ReturnType<typeof openOutbox>>[] = [];
const log: string[] = [];
let answers: Record<string, Answer["outcome"]> = {};

const send = vi.fn<Send>((write) => {
  log.push(write.fn);
  const outcome = answers[write.fn] ?? "sent";
  return Promise.resolve(
    outcome === "refused" ? { outcome, reason: "level_locked" } : { outcome },
  );
});

const outbox = async (sender: Send = send, id = userId) => {
  const box = await openOutbox(id, sender);
  opened.push(box);
  return box;
};
const write = (fn: string): Write => ({ fn, args: { p: fn } });
const names = (writes: Write[]) => writes.map((w) => w.fn);

beforeEach(() => {
  vi.stubGlobal("addEventListener", network.addEventListener.bind(network));
  vi.stubGlobal(
    "removeEventListener",
    network.removeEventListener.bind(network),
  );
  userId = `user-${String(++user)}`;
  log.length = 0;
  answers = {};
  send.mockClear();
});
afterEach(() => {
  for (const box of opened.splice(0)) box.close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// docs/contracts/app.md, Offline.
test("a write is visible at once and sent in order", async () => {
  answers = { a: "retry" };
  const box = await outbox();
  const seen = vi.fn();
  box.subscribe(seen);
  await box.add(write("a"));
  await box.add(write("b"));
  expect(seen).toHaveBeenCalled();
  expect(names(await box.unsent())).toEqual(["a", "b"]);
  await box.flush();
  expect(log).not.toContain("b");

  answers = {};
  log.length = 0;
  await box.flush();
  expect(log).toEqual(["a", "b"]);
  expect(await box.unsent()).toEqual([]);
  expect(send).toHaveBeenLastCalledWith(
    write("b"),
    expect.objectContaining({ userId }),
  );
});

test("unsent writes survive closing the app", async () => {
  answers = { a: "retry" };
  const first = await outbox();
  await first.add(write("a"));
  first.close();

  answers = {};
  const second = await outbox();
  await second.flush();
  expect(await second.unsent()).toEqual([]);
});

test("a refused write is dropped, reported and does not block", async () => {
  answers = { a: "refused" };
  const box = await outbox();
  await box.add(write("a"));
  await box.add(write("b"));
  await box.flush();
  expect(log).toEqual(["a", "b"]);
  expect(await box.unsent()).toEqual([]);
  const [report] = await box.refused();
  expect(report).toMatchObject({ fn: "a", reason: "level_locked" });

  // The report is kept until the learner has seen it.
  box.close();
  const later = await outbox();
  expect(await later.refused()).toHaveLength(1);
  await later.dismiss(report?.id ?? 0);
  expect(await later.refused()).toEqual([]);
});

test("a write that has to wait is retried, later each time", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  answers = { a: "retry" };
  const box = await outbox();
  await box.add(write("a"));
  await box.flush();
  const tries = () => send.mock.calls.length;

  let before = tries();
  await vi.advanceTimersToNextTimerAsync();
  await box.flush();
  expect(tries()).toBeGreaterThan(before);

  // The next wait is longer than the first.
  answers = { a: "retry" };
  before = tries();
  await vi.advanceTimersByTimeAsync(FIRST_RETRY_MS);
  expect(tries()).toBe(before);
});

test("the connection coming back sends at once", async () => {
  answers = { a: "retry" };
  const box = await outbox();
  await box.add(write("a"));
  await box.flush();
  answers = {};
  network.dispatchEvent(new Event("online"));
  await vi.waitFor(async () => {
    expect(await box.unsent()).toEqual([]);
  });
});

test("a send that throws is retried", async () => {
  const box = await outbox(() => Promise.reject(new TypeError("fetch failed")));
  await box.add(write("a"));
  await box.flush();
  expect(names(await box.unsent())).toEqual(["a"]);
  expect(await box.refused()).toEqual([]);
});

test("a send that never answers is given up and retried", async () => {
  const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => {
    const controller = new AbortController();
    setTimeout(() => {
      controller.abort();
    }, 5);
    return controller.signal;
  });
  const box = await outbox(() => new Promise<Answer>(() => undefined));
  await box.add(write("a"));
  await box.flush();
  expect(names(await box.unsent())).toEqual(["a"]);
  expect(timeout).toHaveBeenCalledWith(SEND_TIMEOUT_MS);
  timeout.mockRestore();
});

test("two tabs never send the same write together", async () => {
  let release: (() => void) | undefined;
  const slow = vi.fn<Send>(
    () =>
      new Promise((resolve) => {
        release = () => {
          resolve({ outcome: "sent" });
        };
      }),
  );
  const first = await outbox(slow);
  const second = await outbox(slow);
  const seen = vi.fn();
  second.subscribe(seen);
  await first.add(write("a"));
  const both = Promise.all([first.flush(), second.flush()]);
  await vi.waitFor(() => {
    expect(slow).toHaveBeenCalled();
    expect(seen).toHaveBeenCalled();
  });
  release?.();
  await both;
  expect(slow).toHaveBeenCalledOnce();
});

test("each user has their own outbox", async () => {
  answers = { a: "retry" };
  const mine = await outbox();
  await mine.add(write("a"));
  const theirs = await outbox(send, `${userId}-other`);
  expect(await theirs.unsent()).toEqual([]);
});

test("wiping removes the writes, also under another open tab", async () => {
  const slow = () => new Promise<Answer>(() => undefined);
  const first = await outbox(slow);
  const second = await outbox(slow);
  await first.add(write("a"));
  await second.wipe();
  await expect(first.add(write("b"))).rejects.toThrow();

  const after = await outbox();
  expect(await after.unsent()).toEqual([]);
  expect(await after.refused()).toEqual([]);
});

test("a subscription can be released", async () => {
  const box = await outbox();
  const seen = vi.fn();
  box.subscribe(seen)();
  await box.add(write("a"));
  expect(seen).not.toHaveBeenCalled();
});
