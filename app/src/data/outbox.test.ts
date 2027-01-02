// @vitest-environment node
// Node has the Web Locks and BroadcastChannel that jsdom lacks.
import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  FIRST_RETRY_MS,
  LAST_RETRY_MS,
  SEND_TIMEOUT_MS,
  openOutbox,
  type Answer,
  type Send,
  type Write,
} from "./outbox";
import type { ResultRow } from "./results";
import { wake } from "./wake";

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
  userId = `user-${String(++user)}`;
  log.length = 0;
  answers = {};
  send.mockReset();
});
afterEach(() => {
  for (const box of opened.splice(0)) box.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// docs/contracts/app.md, Offline.
/** An outbox with one write out to a server that never answers. */
async function stuck() {
  const slow = vi.fn<Send>(never);
  const box = await outbox(slow);
  await box.add(write("a"));
  await until(() => slow.mock.calls.length === 1);
  return { slow, box };
}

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

// Turns of the event loop, which fake timers leave alone.
const turn = () => new Promise((resolve) => setImmediate(resolve));
const idle = async () => {
  for (let i = 0; i < 50; i++) await turn();
};
const until = async (done: () => boolean) => {
  for (let i = 0; i < 2000 && !done(); i++) await turn();
  expect(done()).toBe(true);
};
const fakeTimers = () =>
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
// Waits for `ms` of timer time and whatever it sets off.
const pass = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await idle();
};
const sends = () => send.mock.calls.length;
const emptied = (box: Awaited<ReturnType<typeof outbox>>, within?: number) =>
  vi.waitFor(async () => {
    expect(await box.unsent()).toEqual([]);
  }, within);
// For what must happen at once: less than the first retry takes.
const AT_ONCE_MS = 1000;
const never: Send = () => new Promise<Answer>(() => undefined);

// None of these calls flush: the outbox has to send by itself.
test("a write is sent as soon as it is added", async () => {
  const box = await outbox();
  await box.add(write("a"));
  await emptied(box, AT_ONCE_MS);
  expect(log).toEqual(["a"]);
});

test("writes kept from last time are sent on opening", async () => {
  answers = { a: "retry" };
  const first = await outbox();
  await first.add(write("a"));
  first.close();
  answers = {};
  await emptied(await outbox(), AT_ONCE_MS);
});

test("a retry comes by itself, later each time, up to a cap", async () => {
  fakeTimers();
  answers = { a: "retry" };
  const box = await outbox();
  await box.add(write("a"));
  await idle();
  let wait = FIRST_RETRY_MS;
  for (let attempt = 0; attempt < 11; attempt++) {
    const before = sends();
    await pass(wait - 1);
    expect(sends()).toBe(before);
    await pass(1);
    expect(sends()).toBe(before + 1);
    wait = Math.min(wait * 2, LAST_RETRY_MS);
  }
  expect(wait).toBe(LAST_RETRY_MS);

  // Once something is sent, the next wait is short again.
  answers = {};
  await pass(wait);
  expect(await box.unsent()).toEqual([]);
  expect(vi.getTimerCount()).toBe(0);
  answers = { a: "retry" };
  await box.add(write("a"));
  await idle();
  const before = sends();
  await pass(FIRST_RETRY_MS);
  expect(sends()).toBe(before + 1);
});

// Lets a waiting write be retried until the wait has grown well past the first.
const growWait = async () => {
  for (const wait of [1, 2, 4]) await pass(wait * FIRST_RETRY_MS);
};
const expectShortWait = async () => {
  await idle();
  const before = sends();
  await pass(FIRST_RETRY_MS);
  expect(sends()).toBe(before + 1);
};

test("a write that gets through makes the next wait short", async () => {
  fakeTimers();
  answers = { a: "retry", b: "retry" };
  const box = await outbox();
  await box.add(write("a"));
  await box.add(write("b"));
  await idle();
  await growWait();
  answers = { b: "retry" };
  await pass(8 * FIRST_RETRY_MS);
  await expectShortWait();
});

test("a queue another tab has emptied makes the next wait short", async () => {
  fakeTimers();
  answers = { a: "retry" };
  const box = await outbox();
  await box.add(write("a"));
  await idle();
  await growWait();
  const other = await outbox(() => Promise.resolve({ outcome: "sent" }));
  await idle();
  other.close();
  await pass(8 * FIRST_RETRY_MS);
  expect(await box.unsent()).toEqual([]);
  await box.add(write("a"));
  await expectShortWait();
});

test("another tab takes over when the adding one closes", async () => {
  fakeTimers();
  // The adding tab's server never answers; the other tab's does.
  const stuck = vi.fn<Send>(never);
  const first = await outbox(stuck);
  const second = await outbox();
  await idle();
  await first.add(write("a"));
  await until(() => stuck.mock.calls.length === 1);
  await idle();
  first.close();
  await until(() => sends() === 1);
  await idle();
  expect(await second.unsent()).toEqual([]);
});

test("a tab that only heard of a failed write retries it", async () => {
  fakeTimers();
  answers = { a: "retry" };
  const first = await outbox();
  const second = await outbox();
  await idle();
  await first.add(write("a"));
  await idle();
  first.close();
  answers = {};
  await pass(FIRST_RETRY_MS);
  expect(await second.unsent()).toEqual([]);
});

test("nothing is added to the requests while a retry waits", async () => {
  fakeTimers();
  answers = { a: "retry" };
  const box = await outbox();
  await idle();
  await box.add(write("a"));
  await idle();
  for (let i = 0; i < 5; i++) await box.add(write("b"));
  await idle();
  expect(sends()).toBe(1);
});

test("adds made while a send is out start no other request", async () => {
  fakeTimers();
  const { slow, box } = await stuck();
  for (let i = 0; i < 5; i++) await box.add(write("b"));
  await pass(SEND_TIMEOUT_MS);
  expect(slow).toHaveBeenCalledOnce();
});

test("the connection coming back makes the wait short again", async () => {
  fakeTimers();
  answers = { a: "retry" };
  const box = await outbox();
  await box.add(write("a"));
  await idle();
  await growWait();
  network.dispatchEvent(new Event("online"));
  await expectShortWait();
});

test("only the first write is read for each send", async () => {
  const reading = vi.spyOn(IDBObjectStore.prototype, "getAll");
  const box = await outbox();
  await box.add(write("a"));
  await vi.waitFor(() => {
    expect(sends()).toBe(1);
  });
  expect(reading.mock.calls.length).toBeGreaterThan(0);
  for (const call of reading.mock.calls) expect(call).toEqual([null, 1]);
});

test("add then close stores the write and sends nothing", async () => {
  const box = await outbox();
  await idle();
  const adding = box.add(write("a"));
  box.close();
  await expect(adding).resolves.toBeUndefined();
  await idle();
  expect(send).not.toHaveBeenCalled();
});

test("a failure of the device's storage is retried", async () => {
  fakeTimers();
  answers = { a: "retry" };
  const box = await outbox();
  await box.add(write("a"));
  await idle();
  answers = {};
  vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementationOnce(() => {
    throw new Error("disk");
  });
  await pass(FIRST_RETRY_MS);
  expect(await box.unsent()).toHaveLength(1);
  await pass(2 * FIRST_RETRY_MS);
  expect(await box.unsent()).toEqual([]);
});

test("a send that never answers is given up and retried", async () => {
  fakeTimers();
  const { slow } = await stuck();
  await pass(SEND_TIMEOUT_MS);
  expect(slow.mock.lastCall?.[1].signal.aborted).toBe(true);
  await pass(FIRST_RETRY_MS);
  expect(slow).toHaveBeenCalledTimes(2);
});

test("an answer leaves no timer behind", async () => {
  fakeTimers();
  const box = await outbox();
  await box.add(write("a"));
  await idle();
  expect(await box.unsent()).toEqual([]);
  expect(vi.getTimerCount()).toBe(0);
});

test("closing releases the timer, the listener and the channel", async () => {
  fakeTimers();
  answers = { a: "retry" };
  const closing = vi.spyOn(BroadcastChannel.prototype, "close");
  const box = await outbox();
  await box.add(write("a"));
  await idle();
  expect(vi.getTimerCount()).toBe(1);
  box.close();
  expect(vi.getTimerCount()).toBe(0);
  expect(closing).toHaveBeenCalled();
  const locking = vi.spyOn(navigator.locks, "request");
  network.dispatchEvent(new Event("online"));
  expect(locking).not.toHaveBeenCalled();
});

test("closing as it opens sends nothing and keeps no lock", async () => {
  answers = { a: "retry" };
  const first = await outbox();
  await first.add(write("a"));
  first.close();

  const slow = vi.fn<Send>(never);
  (await outbox(slow)).close();
  answers = {};
  await emptied(await outbox(), AT_ONCE_MS);
  expect(slow).not.toHaveBeenCalled();
});

test("a stored write does not reject, whatever happens next", async () => {
  const box = await outbox();
  const failing = vi
    .spyOn(console, "error")
    .mockImplementation(() => undefined);
  box.subscribe(() => {
    throw new Error("listener");
  });
  await box.add(write("a"));
  const adding = box.add(write("b"));
  box.close();
  await expect(adding).resolves.toBeUndefined();
  expect(failing).toHaveBeenCalled();
});

test("add waits for the device to have the write, and asks it to", async () => {
  const box = await outbox();
  const started = vi.spyOn(IDBDatabase.prototype, "transaction");
  const add = vi.spyOn(IDBObjectStore.prototype, "add");
  await box.add(write("a"));
  expect(started).toHaveBeenCalledWith("queue", "readwrite", {
    durability: "strict",
  });
  // A transaction that fails after the request was made.
  add.mockImplementationOnce(function (this: IDBObjectStore, value) {
    add.mockRestore();
    const request = this.add(value);
    this.transaction.abort();
    return request;
  });
  await expect(box.add(write("b"))).rejects.toThrow();
});

test("lists are announced after a send and after a report", async () => {
  answers = { a: "refused" };
  const box = await outbox();
  const other = await outbox();
  const here = vi.fn();
  const there = vi.fn();
  box.subscribe(here);
  other.subscribe(there);
  await box.add(write("a"));
  await vi.waitFor(async () => {
    expect(await box.refused()).toHaveLength(1);
  });
  // Once for the add and once for the answer.
  await vi.waitFor(() => {
    expect(here).toHaveBeenCalledTimes(2);
    expect(there).toHaveBeenCalledTimes(2);
  });
  const [report] = await box.refused();
  await box.dismiss(report?.id ?? 0);
  expect(here).toHaveBeenCalledTimes(3);
});

test("a tab is told when another closes its outbox", async () => {
  const first = await outbox(never);
  const second = await outbox(never);
  const seen = vi.fn();
  first.subscribe(seen);
  expect(first.closed).toBe(false);
  await second.wipe();
  expect(first.closed).toBe(true);
  expect(seen).toHaveBeenCalled();
});

// The oldest browsers in Vite's default target have no AbortSignal.any.
test("a write is sent where AbortSignal.any is missing", async () => {
  const signals = AbortSignal as { any?: unknown };
  const any = signals.any;
  signals.any = undefined;
  try {
    const box = await outbox();
    await box.add(write("a"));
    await emptied(box);
  } finally {
    signals.any = any;
  }
});

// docs/contracts/app.md, Offline: a fresh read of the server's rows.
const nothing = { profile: null, rows: [] };

test("a read replaces the rows, and no write is sent while it is out", async () => {
  const box = await outbox();
  let finish: () => void = () => undefined;
  const reading = box.replace(
    () =>
      new Promise((resolve) => {
        finish = () => {
          resolve(nothing);
        };
      }),
  );
  await box.add(write("a"));
  await idle();
  expect(sends()).toBe(0);
  finish();
  await reading;
  await emptied(box);
});

test("a read is not started once the outbox is closed", async () => {
  const box = await outbox();
  const read = vi.fn(() => Promise.resolve(nothing));
  const reading = box.replace(read);
  box.close();
  await expect(reading).resolves.toBeUndefined();
  expect(read).not.toHaveBeenCalled();
});

test("another tab is told of a write stored as this one closes", async () => {
  const sender = await outbox(() => Promise.resolve({ outcome: "retry" }));
  const other = await outbox(() => Promise.resolve({ outcome: "retry" }));
  const told = vi.fn();
  other.subscribe(told);
  await idle();
  const adding = sender.add(write("a"));
  sender.close();
  await adding;
  await vi.waitFor(() => {
    expect(told).toHaveBeenCalled();
  });
});

test("the connection coming back during a send retries it at once", async () => {
  fakeTimers();
  let fail: () => void = () => undefined;
  const slow = vi.fn<Send>(
    () =>
      new Promise((resolve) => {
        fail = () => {
          resolve({ outcome: "retry" });
        };
      }),
  );
  const box = await outbox(slow);
  await box.add(write("a"));
  await until(() => slow.mock.calls.length === 1);
  network.dispatchEvent(new Event("online"));
  await idle();
  fail();
  await until(() => slow.mock.calls.length === 2);
});

// Mocks (docs/contracts/app.md, A finished mock).
const aMock = (name: string): Write => ({
  fn: "submit_mock",
  args: { p: name },
});
const mocksSent = () =>
  send.mock.calls.flatMap(([one]) =>
    one.fn === "submit_mock" ? [one.args.p] : [],
  );
// One mock that the server does not take, on fake timers.
async function waitingMock() {
  fakeTimers();
  answers = { submit_mock: "retry" };
  const box = await outbox();
  await box.add(aMock("one"));
  await idle();
  expect(sends()).toBe(1);
  return box;
}

// A mock that fails after the outbox was empty waits no longer than the first.
async function newMockIsSoonTriedAgain(
  box: Awaited<ReturnType<typeof outbox>>,
) {
  answers = { submit_mock: "retry" };
  await box.add(aMock("two"));
  await idle();
  const before = sends();
  await pass(FIRST_RETRY_MS);
  expect(sends()).toBe(before + 1);
}

async function aMockAdded(name: string) {
  const box = opened.at(-1);
  await box?.add(aMock(name));
  await idle();
}

test("a mock is tried again later each time, up to a cap", async () => {
  await waitingMock();
  let wait = FIRST_RETRY_MS;
  for (let tries = 2; tries <= 11; tries++) {
    await pass(wait - 1);
    expect(sends()).toBe(tries - 1);
    await pass(1);
    expect(sends()).toBe(tries);
    wait = Math.min(wait * 2, LAST_RETRY_MS);
  }
  expect(wait).toBe(LAST_RETRY_MS);
});

test("flush sends a waiting mock at once", async () => {
  const box = await waitingMock();
  await box.flush();
  expect(sends()).toBe(2);
});

test("the connection coming back sends a waiting mock at once", async () => {
  await waitingMock();
  for (const wait of [1, 2, 4]) await pass(wait * FIRST_RETRY_MS);
  network.dispatchEvent(new Event("online"));
  await idle();
  expect(sends()).toBe(5);
  // And the wait is short again.
  await pass(FIRST_RETRY_MS);
  expect(sends()).toBe(6);
});

test("a mock that gets through makes the next wait short", async () => {
  const box = await waitingMock();
  for (const wait of [1, 2, 4]) await pass(wait * FIRST_RETRY_MS);
  answers = {};
  await pass(8 * FIRST_RETRY_MS);
  expect(await box.unsent()).toEqual([]);
  await newMockIsSoonTriedAgain(box);
});

test("a mock that gets through shortens the wait of one still waiting", async () => {
  await waitingMock();
  for (const wait of [1, 2, 4]) await pass(wait * FIRST_RETRY_MS);
  send.mockResolvedValueOnce({ outcome: "sent" });
  await aMockAdded("two");
  // The clock already set runs out, and the next is short.
  await pass(8 * FIRST_RETRY_MS);
  const before = sends();
  await pass(2 * FIRST_RETRY_MS);
  expect(sends()).toBe(before + 1);
});

test("a queue without the waiting mock makes the next wait short", async () => {
  const box = await waitingMock();
  for (const wait of [1, 2, 4]) await pass(wait * FIRST_RETRY_MS);
  // Another tab sends it.
  answers = {};
  const other = await outbox();
  await other.flush();
  other.close();
  // This one hears of it, and its clock goes.
  await idle();
  expect(await box.unsent()).toEqual([]);
  expect(vi.getTimerCount()).toBe(0);
  await newMockIsSoonTriedAgain(box);
});

test("closing stops the mock's retry", async () => {
  const box = await waitingMock();
  box.close();
  expect(vi.getTimerCount()).toBe(0);
});

test("a new write leaves a waiting mock to its time; a new mock is sent", async () => {
  const box = await waitingMock();
  await box.add(write("a"));
  await idle();
  expect(log).toEqual(["submit_mock", "a"]);
  await box.add(aMock("two"));
  await idle();
  expect(mocksSent()).toEqual(["one", "two"]);
  // One clock for both.
  await pass(FIRST_RETRY_MS);
  expect(mocksSent()).toEqual(["one", "two", "one", "two"]);
});

// Two mocks queued on a server that takes `ms` to answer a mock, and a read
// asked for behind them: whether it has run, and what was sent.
async function readBehind(ms: number, answer: Answer) {
  fakeTimers();
  answers = { submit_mock: "retry" };
  const first = await outbox();
  await first.add(aMock("one"));
  await first.add(aMock("two"));
  await idle();
  first.close();
  send.mockImplementation((one) => {
    log.push(String(one.args.p));
    return new Promise((done) => setTimeout(done, ms, answer));
  });
  send.mockClear();
  log.length = 0;
  const box = await outbox();
  let read = false;
  void box.replace(() => {
    read = true;
    return Promise.resolve({ profile: null, rows: [] });
  });
  await idle();
  return { read: () => read };
}

test("a read waits for one round, each mock in it once", async () => {
  const { read } = await readBehind(10_000, { outcome: "retry" });
  await pass(10_000);
  expect(read()).toBe(false);
  // The first one's retry time came long ago, and does not send it again.
  await pass(10_000);
  expect(read()).toBe(true);
  expect(log.slice(0, 2)).toEqual(["one", "two"]);
});

test("a mock that gets no answer ends the round", async () => {
  const { read } = await readBehind(SEND_TIMEOUT_MS + 1, { outcome: "sent" });
  await pass(SEND_TIMEOUT_MS);
  expect(read()).toBe(true);
  expect(log).toEqual(["one"]);
  // Both wait for the same time, and the other one goes first.
  await pass(FIRST_RETRY_MS);
  expect(log).toEqual(["one", "two"]);
});

test("a mock that never gets an answer does not stop the later ones", async () => {
  fakeTimers();
  send.mockImplementation((one) => {
    log.push(String(one.args.p));
    return one.args.p === "one"
      ? new Promise<Answer>(() => undefined)
      : Promise.resolve({ outcome: "sent" });
  });
  const box = await outbox();
  await box.add(aMock("one"));
  await box.add(aMock("two"));
  await box.add(aMock("three"));
  await idle();
  await pass(SEND_TIMEOUT_MS);
  await pass(FIRST_RETRY_MS);
  expect(names(await box.unsent())).toHaveLength(1);
  // The others have gone, and it is tried again from the start of the queue.
  expect(log).toEqual(["one", "two", "three", "one"]);
});

test("when the connection comes back the oldest mock goes first", async () => {
  const { read } = await readBehind(1000, {
    outcome: "retry",
    unanswered: true,
  });
  await pass(1000);
  expect(read()).toBe(true);
  network.dispatchEvent(new Event("online"));
  await idle();
  expect(log).toEqual(["one", "one"]);
});

test("a send told that nothing came back ends the round too", async () => {
  const { read } = await readBehind(1000, {
    outcome: "retry",
    unanswered: true,
  });
  await pass(1000);
  expect(read()).toBe(true);
  expect(log).toEqual(["one"]);
});

test("a mock whose answer cannot be stored waits longer each time", async () => {
  fakeTimers();
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the store
  const real = IDBObjectStore.prototype.delete;
  vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(function (
    this: IDBObjectStore,
    key,
  ) {
    if (this.name === "queue") throw new Error("full");
    return real.call(this, key);
  });
  const box = await outbox();
  await box.add(aMock("one"));
  await box.add(aMock("two"));
  await idle();
  // Ten minutes, in steps no longer than the shortest wait.
  for (let step = 0; step < 300; step++) await pass(FIRST_RETRY_MS);
  // 2, 4, 8 and so on seconds apart: nine rounds, not three hundred. The round
  // ends at the mock that could not be stored.
  expect(sends()).toBeLessThan(12);
  expect(mocksSent()).not.toContain("two");
  expect(await box.unsent()).toHaveLength(2);
});

// docs/contracts/app.md, Offline: a write that cannot be sent keeps back only
// those after it that touch the same thing.
const reviews = (word: string): Write => ({
  fn: "put_reviews",
  args: { p_items: [{ kind: "word", item_key: word }] },
});
const save = (word: string): Write => ({
  fn: "save_items",
  args: { p_kind: "word", p_items: [{ item_key: word }] },
});
const quiz: Write = { fn: "save_quiz_result", args: {} };
const retest: Write = { fn: "add_retests", args: {} };
const clear: Write = { fn: "clear_retest", args: {} };
const level: Write = { fn: "set_level", args: {} };
const unknown: Write = { fn: "from_a_later_version", args: {} };
const mock = aMock("m");

// The server fails the first of these, and takes every other one.
async function failingFirst(writes: Write[], answer: Answer | "never") {
  fakeTimers();
  const first = JSON.stringify(writes[0]);
  const taken: Write[] = [];
  send.mockImplementation((one) => {
    if (JSON.stringify(one) === first)
      return answer === "never"
        ? new Promise<Answer>(() => undefined)
        : Promise.resolve(answer);
    taken.push({ fn: one.fn, args: one.args });
    return Promise.resolve({ outcome: "sent" });
  });
  const box = await outbox();
  for (const one of writes) await box.add(one);
  await idle();
  const kept = async () =>
    (await box.unsent()).map(({ fn, args }) => ({ fn, args }));
  return { box, taken, kept };
}

test.each([
  ["a review of a word", reviews("a"), [reviews("b"), quiz, retest, level]],
  ["a level change", level, [reviews("a"), quiz, retest, mock]],
  ["a quiz result", quiz, [reviews("a"), save("a"), level, retest]],
  ["a retest change", retest, [reviews("a"), level, quiz]],
  ["a saved word", save("a"), [reviews("b"), quiz, retest]],
  ["a mock", mock, [level, quiz, retest, reviews("a"), aMock("n")]],
  ["a write it does not know", unknown, [mock]],
])("%s that fails keeps no independent write back", async (_, bad, others) => {
  const { taken, kept } = await failingFirst([bad, ...others], {
    outcome: "retry",
  });
  expect(taken).toEqual(others);
  expect(await kept()).toEqual([bad]);
});

test.each([
  ["a review of the same word", reviews("a"), reviews("a")],
  ["saving a word under review", reviews("a"), save("a")],
  ["a review of a word being saved", save("a"), reviews("a")],
  ["another saved word", save("a"), save("b")],
  ["saving a word after a level change", level, save("a")],
  ["a level change after saving a word", save("a"), level],
  ["another level change", level, level],
  ["clearing after adding to retest", retest, clear],
  ["adding to retest after clearing", clear, retest],
  ["another quiz result", quiz, quiz],
  ["a write it does not know", quiz, unknown],
  ["what follows a write it does not know", unknown, quiz],
])("%s waits for the one that failed", async (_, bad, after) => {
  // Told apart from the first even where the two are alike.
  const next = { ...after, args: { ...after.args, second: true } };
  const { box, taken, kept } = await failingFirst([bad, next], {
    outcome: "retry",
  });
  expect(taken).toEqual([]);
  expect(await kept()).toEqual([bad, next]);
  // Both go once the first gets through, in their order and once each.
  send.mockReset();
  await box.flush();
  expect(send.mock.calls.map(([one]) => one)).toEqual([bad, next]);
  expect(await box.unsent()).toEqual([]);
});

test("what waits behind a waiting write holds its own back", async () => {
  const both: Write = {
    fn: "put_reviews",
    args: {
      p_items: [
        { kind: "word", item_key: "a" },
        { kind: "word", item_key: "b" },
      ],
    },
  };
  const { taken, kept } = await failingFirst(
    [reviews("a"), both, reviews("b"), reviews("c")],
    { outcome: "retry" },
  );
  expect(taken).toEqual([reviews("c")]);
  expect(await kept()).toEqual([reviews("a"), both, reviews("b")]);
});

test("a write that never gets an answer keeps no independent one back", async () => {
  const { taken, kept } = await failingFirst(
    [reviews("a"), reviews("a"), quiz],
    "never",
  );
  await pass(SEND_TIMEOUT_MS);
  await pass(FIRST_RETRY_MS);
  expect(taken).toEqual([quiz]);
  expect(await kept()).toEqual([reviews("a"), reviews("a")]);
});

test("a mock that never gets an answer keeps none back in short visits", async () => {
  const taken: unknown[] = [];
  send.mockImplementation((one) => {
    if (one.args.p === "one") return new Promise<Answer>(() => undefined);
    taken.push(one.args.p);
    return Promise.resolve({ outcome: "sent" });
  });
  const first = await outbox();
  await first.add(aMock("one"));
  await first.add(aMock("two"));
  await idle();
  // Closed long before the send gives up, so nothing is ever answered.
  first.close();
  await idle();
  await outbox();
  await idle();
  expect(taken).toEqual(["two"]);
});

// Each send hangs until the test answers it.
function held() {
  const answer: ((a: Answer) => void)[] = [];
  send.mockImplementation(
    () =>
      new Promise((resolve) => {
        answer.push(resolve);
      }),
  );
  return answer;
}
const noAnswer: Answer = { outcome: "retry", unanswered: true };

test("the connection coming back during a silent send does not send it again first", async () => {
  fakeTimers();
  const answer = held();
  const box = await outbox();
  await box.add(aMock("a"));
  await box.add(aMock("b"));
  await until(() => sends() === 1);
  network.dispatchEvent(new Event("online"));
  await idle();
  answer[0]?.(noAnswer);
  await until(() => sends() === 2);
  answer[1]?.({ outcome: "sent" });
  await until(() => sends() === 3);
  expect(mocksSent()).toEqual(["a", "b", "a"]);
});

test("a write added while a silent send is out does not wait for its retry", async () => {
  fakeTimers();
  send.mockImplementation((one) =>
    one.args.p === "a"
      ? new Promise<Answer>(() => undefined)
      : Promise.resolve({ outcome: "sent" }),
  );
  const box = await outbox();
  await box.add(aMock("a"));
  await until(() => sends() === 1);
  await box.add(aMock("b"));
  await pass(SEND_TIMEOUT_MS);
  expect(mocksSent()).toEqual(["a", "b"]);
});

test("a tab opened earlier starts with the writes after the silent one", async () => {
  const other = vi.fn<Send>(() => Promise.resolve({ outcome: "sent" }));
  send.mockImplementation(never);
  const first = await outbox();
  // Open before anything was sent, and behind the first for the lock.
  await outbox(other);
  await first.add(aMock("a"));
  await until(() => sends() === 1);
  await first.add(aMock("b"));
  first.close();
  await until(() => other.mock.calls.length === 2);
  expect(other.mock.calls.map(([one]) => one.args.p)).toEqual(["b", "a"]);
});

test("the retry's time changes nothing under a send that is out", async () => {
  fakeTimers();
  const answer = held();
  const box = await outbox();
  await box.add(aMock("a"));
  await until(() => sends() === 1);
  answer[0]?.({ outcome: "retry" });
  await idle();
  await box.add(aMock("b"));
  await until(() => sends() === 2);
  await pass(FIRST_RETRY_MS);
  answer[1]?.({ outcome: "sent" });
  await until(() => sends() === 3);
  answer[2]?.({ outcome: "retry" });
  await idle();
  // The retry after this one waits twice as long, though "b" got through.
  await pass(FIRST_RETRY_MS);
  expect(mocksSent()).toEqual(["a", "b", "a"]);
  await pass(FIRST_RETRY_MS);
  expect(mocksSent()).toEqual(["a", "b", "a", "a"]);
});

test("the retry holds every write that failed, not only the first", async () => {
  fakeTimers();
  send.mockResolvedValue({ outcome: "retry" });
  const box = await outbox();
  for (const name of ["a", "b", "c"]) {
    await box.add(aMock(name));
    await idle();
  }
  expect(mocksSent()).toEqual(["a", "b", "c"]);
});

// A device that will not take the next write into its queue, and takes the rest.
function refuseNext() {
  const spy = vi
    .spyOn(IDBObjectStore.prototype, "add")
    .mockImplementationOnce(function (this: IDBObjectStore, value) {
      spy.mockRestore();
      const request = this.add(value);
      this.transaction.abort();
      return request;
    });
}
const levelTo = (level: number): Write => ({
  fn: "set_level",
  args: { p_level: level },
});

test("a write the device cannot keep goes before the ones made after it", async () => {
  const answer = held();
  const box = await outbox();
  await box.add(aMock("m"));
  await until(() => sends() === 1);
  refuseNext();
  const first = box.addOrSend(levelTo(3));
  const second = box.addOrSend(levelTo(1));
  await expect(second).resolves.toBe(true);
  for (let i = 0; i < 3; i++) {
    await until(() => sends() === i + 1);
    answer[i]?.({ outcome: "sent" });
  }
  await expect(first).resolves.toBe(false);
  expect(send.mock.calls.map(([one]) => one.args.p_level)).toEqual([
    undefined,
    3,
    1,
  ]);
});

test("a write built on a state the server did not take is not sent at once either", async () => {
  const review = (based_on: string | null, last_reviewed_at: string) => ({
    fn: "put_reviews",
    args: {
      p_items: [{ kind: "word", item_key: "a", based_on, last_reviewed_at }],
    },
  });
  const day = (n: number) => `2026-03-0${String(n)}T00:00:00Z`;
  send.mockResolvedValue({
    outcome: "sent",
    lost: [`word a ${String(Date.parse(day(1)))}`],
  });
  const box = await outbox();
  refuseNext();
  await box.addOrSend(review(null, day(1)));
  refuseNext();
  await box.addOrSend(review(day(1), day(2)));
  expect(sends()).toBe(1);
});

test("a full device still sends what waits, after a state was lost", async () => {
  let state: "retry" | "sent" = "retry";
  send.mockImplementation((one) =>
    Promise.resolve(
      one.args.p === "two"
        ? { outcome: "sent", lost: ["word a 1"] }
        : { outcome: state },
    ),
  );
  const box = await outbox();
  await box.add(aMock("one"));
  await idle();
  // Nothing is added or written from here on.
  for (const method of ["add", "put"] as const)
    vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(() => {
      throw new Error("full");
    });
  await box.addOrSend(aMock("two"));
  state = "sent";
  await box.flush();
  expect(await box.unsent()).toEqual([]);
});

test("marks kept later are not hidden by those a device would not keep", async () => {
  const box = await outbox();
  const marked = (band: number) => ({
    id: "m",
    status: "final" as const,
    band,
  });
  await box.replace(() =>
    Promise.resolve({ ...nothing, results: [marked(0)] }),
  );
  const full = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementation(() => {
      throw new Error("full");
    });
  await box.keepMock(marked(1) as unknown as ResultRow, undefined);
  full.mockRestore();
  await box.keepMock(marked(2) as unknown as ResultRow, undefined);
  expect((await box.snapshot()).results).toEqual([marked(2)]);
});

// Another tab's wipe may ask the moment the database is open, and is missed by a
// connection that is not listening yet: nothing is read before it listens.
test("the outbox listens for a wipe before it first reads", async () => {
  let listening: boolean | undefined;
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the database
  const real = IDBDatabase.prototype.transaction;
  vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(function (
    this: IDBDatabase,
    ...args
  ) {
    listening ??= Boolean(this.onversionchange);
    return real.apply(this, args);
  });
  await outbox();
  await idle();
  expect(listening).toBe(true);
});

// docs/contracts/app.md, A server that sleeps: a mock handed in meanwhile.
test("what waits is sent as soon as the server has woken", async () => {
  vi.stubEnv("VITE_SERVER_SLEEPS", "true");
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal("fetch", () =>
    Promise.resolve(Response.json({ ok: true, open: [] })),
  );
  vi.stubGlobal("localStorage", { setItem: () => undefined });
  answers = { a: "retry" };
  // The outbox's own next try never comes.
  fakeTimers();
  const box = await outbox();
  await box.add(write("a"));
  await until(() => log.length > 0);
  await idle();
  answers = {};
  await wake("https://outbox.test");
  await idle();
  expect(await box.unsent()).toEqual([]);
  vi.unstubAllEnvs();
});
