// docs/contracts/app.md, A new version.

import { act, renderHook } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
  type MockInstance,
} from "vitest";
import {
  GIVE_UP_MESSAGE,
  STARTED_MESSAGE,
  TAKE_OVER_WITHIN_MS,
  UPDATE_MESSAGE,
} from "./config";
import { CHECK_EVERY_MS } from "./update";

let seen: DocumentVisibilityState;
// Each test imports the module anew, and the one before must stop listening.
let listening: MockInstance<typeof addEventListener>;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  listening = vi.spyOn(globalThis, "addEventListener");
  seen = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => seen);
});
afterEach(() => {
  vi.useRealTimers();
  for (const [type, listener] of listening.mock.calls)
    removeEventListener(type, listener);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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
  const running = newWorker();
  const registration = Object.assign(new EventTarget(), {
    active: active ? running : null,
    waiting,
    installing,
    update: vi.fn(() => Promise.resolve()),
  });
  const container = Object.assign(new EventTarget(), {
    controller: controller ? running : null,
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
  return { app, registration, container, running, state, fire };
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

// The two numbers of the contract.
test("8 seconds for the take over, and a look at most once an hour", () => {
  expect([TAKE_OVER_WITHIN_MS, CHECK_EVERY_MS]).toEqual([8_000, 3_600_000]);
});

test("the worker in charge is told that a page has started", async () => {
  const { running } = await start();
  expect(running.postMessage).toHaveBeenCalledExactlyOnceWith(STARTED_MESSAGE);
});

test("nothing is asked of a worker before the tap", async () => {
  const waiting = newWorker();
  const { running } = await start({ waiting });
  await vi.advanceTimersByTimeAsync(10 * CHECK_EVERY_MS);
  expect(waiting.postMessage).not.toHaveBeenCalled();
  expect(running.postMessage).not.toHaveBeenCalledWith(GIVE_UP_MESSAGE);
});

test("the tap asks once, and it is taken when the new one has taken over", async () => {
  const waiting = newWorker();
  const { app, container, running, state, fire } = await start({ waiting });
  act(() => {
    app.takeUpdate();
    app.takeUpdate();
  });
  expect(state.result.current).toBe("loading");
  expect(running.postMessage).toHaveBeenLastCalledWith(GIVE_UP_MESSAGE);
  expect(running.postMessage).toHaveBeenCalledTimes(2);
  expect(waiting.postMessage).toHaveBeenCalledExactlyOnceWith(UPDATE_MESSAGE);
  fire(container, "controllerchange");
  expect(state.result.current).toBe("taken");
  // The time running out changes nothing then.
  await act(() => vi.advanceTimersByTimeAsync(TAKE_OVER_WITHIN_MS));
  expect(state.result.current).toBe("taken");
});

test.each([false, true])(
  "a take over that has not come is said to be slow, and counts when it does (put away: %s)",
  async (away) => {
    const { app, container, state, fire } = await start({
      waiting: newWorker(),
    });
    act(() => {
      app.takeUpdate();
    });
    await act(() => vi.advanceTimersByTimeAsync(TAKE_OVER_WITHIN_MS - 1));
    expect(state.result.current).toBe("loading");
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(state.result.current).toBe("slow");
    if (away)
      act(() => {
        app.putUpdateAway();
      });
    fire(container, "controllerchange");
    expect(state.result.current).toBe("taken");
  },
);

test("another tab's tap leaves this one running until it is asked", async () => {
  const { app, registration, container, state, fire } = await start({
    waiting: newWorker(),
  });
  registration.waiting = null;
  fire(container, "controllerchange");
  expect(state.result.current).toBe("ready");
  act(() => {
    app.takeUpdate();
  });
  expect(state.result.current).toBe("taken");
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
  // A look that fails, as with no connection, breaks nothing. A plain function:
  // a mock would handle the rejection itself.
  let failed = 0;
  registration.update = (() => {
    failed += 1;
    return Promise.reject(new TypeError("offline"));
  }) as typeof registration.update;
  await vi.advanceTimersByTimeAsync(1);
  back("visible");
  expect(failed).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
});

// The browser can fail a file asked for as the new version takes over.
const miss = () => {
  act(() => {
    dispatchEvent(new Event("vite:preloadError"));
  });
};
// jsdom cannot load a page: it says so on the console, through this.
const loads = () => {
  const reload = vi.fn();
  vi.stubGlobal("location", { pathname: "/test/mock/mini", reload });
  return reload;
};

// What stands in place of a screen that never showed, once it is up.
const stuck = (app: typeof import("./update")) =>
  renderHook(() => {
    app.useNeverShown();
  });
// The tap, with the new version waiting.
async function tapped() {
  const reload = loads();
  const started = await start({ waiting: newWorker() });
  act(() => {
    started.app.takeUpdate();
  });
  const takeOver = () => {
    started.fire(started.container, "controllerchange");
  };
  return { ...started, reload, takeOver };
}
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

test.each(["before", "after"])(
  "a screen missed %s the take over is loaded again once it has come",
  async (when) => {
    const { app, reload, takeOver } = await tapped();
    if (when === "after") takeOver();
    miss();
    stuck(app);
    if (when === "before") {
      expect(reload).not.toHaveBeenCalled();
      takeOver();
    }
    expect(reload).toHaveBeenCalledOnce();
  },
);

test("a screen that is showing is not loaded again for what it asks", async () => {
  const { reload, takeOver } = await tapped();
  miss();
  takeOver();
  miss();
  expect(reload).not.toHaveBeenCalled();
});

test.each([
  [TAKE_OVER_WITHIN_MS, 1],
  [TAKE_OVER_WITHIN_MS + 1, 0],
  [3_600_000, 0],
])(
  "a miss %i ms before or after the take over counts %i times",
  async (apart, times) => {
    for (const first of ["miss", "take over"]) {
      vi.resetModules();
      const { app, reload, takeOver } = await tapped();
      // The slow notice comes at 8 s, and does not decide this.
      const acts = first === "miss" ? [miss, takeOver] : [takeOver, miss];
      acts[0]?.();
      await later(apart);
      acts[1]?.();
      stuck(app);
      expect(reload).toHaveBeenCalledTimes(times);
    }
  },
);

test("a screen missed with no tap loads nothing", async () => {
  const reload = loads();
  const { app, registration, container, fire } = await start({
    waiting: newWorker(),
  });
  miss();
  stuck(app);
  // Another tab's tap.
  registration.waiting = null;
  fire(container, "controllerchange");
  miss();
  act(() => {
    app.takeUpdate();
  });
  expect(reload).not.toHaveBeenCalled();
});

test.each(["with", "without"])(
  "leaving the address forgets the miss, %s a screen that never showed up",
  async (standIn) => {
    const { app, reload, takeOver } = await tapped();
    miss();
    const first = standIn === "with" ? stuck(app) : undefined;
    location.pathname = "/vocabulary";
    first?.unmount();
    app.forgetLeftMiss();
    location.pathname = "/test/mock/mini";
    app.forgetLeftMiss();
    stuck(app);
    takeOver();
    expect(reload).not.toHaveBeenCalled();
  },
);

test("another screen that never showed is not loaded for a miss elsewhere", async () => {
  const { app, reload, takeOver } = await tapped();
  // With nothing missed, one comes and goes.
  stuck(app).unmount();
  miss();
  location.pathname = "/vocabulary/learn";
  stuck(app);
  takeOver();
  expect(reload).not.toHaveBeenCalled();
});

test("what stands for the screen, drawn again at its address, keeps the miss", async () => {
  const { app, reload, takeOver } = await tapped();
  miss();
  stuck(app).unmount();
  app.forgetLeftMiss();
  stuck(app);
  takeOver();
  expect(reload).toHaveBeenCalledOnce();
});
