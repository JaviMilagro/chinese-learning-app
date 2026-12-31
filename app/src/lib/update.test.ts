// docs/contracts/app.md, A new version.

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { UPDATE_MESSAGE } from "./config";
import { CHECK_EVERY_MS, TAKE_OVER_WITHIN_MS } from "./update";

const reload = vi.fn();
let seen: DocumentVisibilityState;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  reload.mockReset();
  seen = "visible";
  vi.stubGlobal("location", { reload });
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => seen);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const newWorker = () =>
  Object.assign(new EventTarget(), { postMessage: vi.fn() });
type Worker = ReturnType<typeof newWorker>;

// A registration and its container, as far as the module reads them.
async function start({
  controller = true,
  active = true,
  waiting = null as Worker | null,
  installing = null as Worker | null,
} = {}) {
  const registration = Object.assign(new EventTarget(), {
    active: active ? {} : null,
    waiting,
    installing,
    update: vi.fn(() => Promise.resolve()),
  });
  const container = Object.assign(new EventTarget(), {
    controller: controller ? {} : null,
  });
  const app = await import("./update");
  app.watchForUpdate(
    container as unknown as ServiceWorkerContainer,
    registration as unknown as ServiceWorkerRegistration,
  );
  const state = renderHook(app.useUpdate);
  const fire = (target: EventTarget, type: string) => {
    act(() => {
      target.dispatchEvent(new Event(type));
    });
  };
  return { app, registration, container, state, fire };
}

test("a version already waiting is ready", async () => {
  const { state } = await start({ waiting: newWorker() });
  expect(state.result.current).toBe("ready");
});

// Not completely stored: nothing is said of it.
test("a version is ready once it is installed, not while it installs", async () => {
  const worker = newWorker();
  const { registration, state, fire } = await start();
  registration.installing = worker;
  fire(registration, "updatefound");
  fire(worker, "statechange");
  expect(state.result.current).toBe("none");
  registration.waiting = worker;
  fire(worker, "statechange");
  expect(state.result.current).toBe("ready");
});

test("an install under way at the start is followed", async () => {
  const worker = newWorker();
  const { registration, state, fire } = await start({ installing: worker });
  registration.waiting = worker;
  fire(worker, "statechange");
  expect(state.result.current).toBe("ready");
});

test("the first worker of all is no new version", async () => {
  const worker = newWorker();
  const { registration, container, state, fire } = await start({
    controller: false,
    active: false,
    installing: worker,
  });
  // For a moment it waits, with nothing running.
  registration.waiting = worker;
  fire(worker, "statechange");
  fire(container, "controllerchange");
  expect(state.result.current).toBe("none");
  // The next change of worker is one.
  fire(container, "controllerchange");
  expect(state.result.current).toBe("ready");
});

test("nothing is asked of the waiting worker before the tap", async () => {
  const waiting = newWorker();
  await start({ waiting });
  await vi.advanceTimersByTimeAsync(10 * 3_600_000);
  expect(waiting.postMessage).not.toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();
});

test("the tap asks once, and loads when the new one takes over", async () => {
  const waiting = newWorker();
  const { app, container, state, fire } = await start({ waiting });
  act(() => {
    app.takeUpdate();
    app.takeUpdate();
  });
  expect(state.result.current).toBe("loading");
  expect(waiting.postMessage).toHaveBeenCalledExactlyOnceWith(UPDATE_MESSAGE);
  expect(reload).not.toHaveBeenCalled();
  fire(container, "controllerchange");
  expect(reload).toHaveBeenCalledOnce();
});

test("a new version that does not take over is given up for a reload", async () => {
  const { app } = await start({ waiting: newWorker() });
  act(() => {
    app.takeUpdate();
  });
  await vi.advanceTimersByTimeAsync(TAKE_OVER_WITHIN_MS - 1);
  expect(reload).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(reload).toHaveBeenCalledOnce();
});

test("another tab's tap leaves this one running until it is asked", async () => {
  const { app, registration, container, state, fire } = await start({
    waiting: newWorker(),
  });
  registration.waiting = null;
  fire(container, "controllerchange");
  expect(state.result.current).toBe("ready");
  expect(reload).not.toHaveBeenCalled();
  act(() => {
    app.takeUpdate();
  });
  expect(reload).toHaveBeenCalledOnce();
});

test("put away, it stays away while the app runs", async () => {
  const worker = newWorker();
  const { app, registration, state, fire } = await start({ waiting: worker });
  act(() => {
    app.putUpdateAway();
  });
  registration.installing = worker;
  fire(registration, "updatefound");
  fire(worker, "statechange");
  expect(state.result.current).toBe("put-away");
  act(() => {
    app.takeUpdate();
  });
  expect(worker.postMessage).not.toHaveBeenCalled();
});

test("a new version is looked for at the start and on coming back, at most hourly", async () => {
  const { registration, fire } = await start();
  const back = (state: DocumentVisibilityState) => {
    seen = state;
    fire(document, "visibilitychange");
  };
  expect(registration.update).toHaveBeenCalledTimes(1);
  // Never on a poll.
  await vi.advanceTimersByTimeAsync(5 * CHECK_EVERY_MS);
  expect(registration.update).toHaveBeenCalledTimes(1);
  back("hidden");
  expect(registration.update).toHaveBeenCalledTimes(1);
  back("visible");
  expect(registration.update).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS - 1);
  back("visible");
  expect(registration.update).toHaveBeenCalledTimes(2);
  // A look that fails, as with no connection, breaks nothing.
  registration.update.mockRejectedValueOnce(new TypeError("offline"));
  await vi.advanceTimersByTimeAsync(1);
  back("visible");
  expect(registration.update).toHaveBeenCalledTimes(3);
});
