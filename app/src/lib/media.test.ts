import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  downloadMedia,
  imageUrl,
  IN_CHARGE_WITHIN_MS,
  KEPT_WITHIN_MS,
  MediaError,
} from "./media";

// What the worker would keep. It keeps a file as it is fetched.
const store = new Set<string>();
// The addresses it fails to keep.
let lost: (url: string) => boolean;
let fetched: string[];
let asked: (url: string) => Promise<Response>;

beforeEach(() => {
  store.clear();
  lost = () => false;
  fetched = [];
  asked = (url) => {
    if (!lost(url)) store.add(url);
    return Promise.resolve(new Response("sound"));
  };
  vi.stubGlobal("caches", {
    match: (url: string) =>
      Promise.resolve(store.has(url) ? new Response() : undefined),
  });
  vi.stubGlobal("fetch", (url: string) => {
    fetched.push(url);
    return asked(url);
  });
  vi.stubGlobal("navigator", { serviceWorker: { controller: {} } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const media = { audio: ["a/1.mp4", "a/2.mp4"], images: ["p/1.webp"] };

test("every file is fetched once and counted, the data saver or not", async () => {
  vi.stubGlobal("navigator", {
    serviceWorker: { controller: {} },
    connection: { saveData: true },
  });
  const progress = vi.fn();
  await downloadMedia(
    { audio: [...media.audio, "a/1.mp4"], images: media.images },
    progress,
  );
  expect(fetched).toEqual([
    "/audio/a/1.mp4",
    "/audio/a/2.mp4",
    imageUrl("p/1.webp"),
  ]);
  expect(progress.mock.calls).toEqual([
    [1, 3],
    [2, 3],
    [3, 3],
  ]);
});

test("a file already kept is not asked for again, and needs no connection", async () => {
  await downloadMedia(media);
  fetched = [];
  asked = () => Promise.reject(new TypeError("offline"));
  await downloadMedia(media);
  expect(fetched).toEqual([]);
});

test("nothing to store needs no worker", async () => {
  vi.stubGlobal("navigator", {});
  await downloadMedia({ audio: [], images: [] });
});

// More than are fetched at once.
const twelve = {
  audio: Array.from({ length: 12 }, (_, i) => `a/${String(i)}.mp4`),
  images: [],
};
const cannot = { name: "MediaError", reason: "cannot-keep" };
const failed = { name: "MediaError", reason: "not-fetched" };

// A browser whose worker does not answer for the page yet.
function uncontrolled(registration: object | undefined) {
  let changed: () => void = () => undefined;
  const serviceWorker = {
    controller: null as object | null,
    getRegistration: () => Promise.resolve(registration),
    addEventListener: (_type: string, listener: () => void) => {
      changed = listener;
    },
  };
  vi.stubGlobal("navigator", { serviceWorker });
  return () => {
    serviceWorker.controller = {};
    changed();
  };
}

test("a browser with no service workers cannot keep files", async () => {
  vi.stubGlobal("navigator", {});
  await expect(downloadMedia(media)).rejects.toBeInstanceOf(MediaError);
  await expect(downloadMedia(media)).rejects.toMatchObject(cannot);
  expect(fetched).toEqual([]);
});

test.each([
  ["none registered", undefined],
  ["a hard reload", { active: { state: "activated" } }],
])("with %s it rejects at once", async (_, registration) => {
  uncontrolled(registration);
  await expect(downloadMedia(media)).rejects.toMatchObject(cannot);
  expect(fetched).toEqual([]);
});

test("on a first visit the worker being installed is waited for", async () => {
  vi.useFakeTimers();
  const takesCharge = uncontrolled({ active: null });
  const all = downloadMedia(media);
  await vi.advanceTimersByTimeAsync(IN_CHARGE_WITHIN_MS - 1);
  expect(fetched).toEqual([]);
  takesCharge();
  await all;
  expect(fetched).toHaveLength(3);
});

test("one that does not come in time is given up", async () => {
  vi.useFakeTimers();
  uncontrolled({ active: { state: "activating" } });
  const all = expect(downloadMedia(media)).rejects.toMatchObject(cannot);
  await vi.advanceTimersByTimeAsync(IN_CHARGE_WITHIN_MS);
  await all;
});

test.each([
  ["a missing file", new Response("", { status: 404 })],
  [
    "the app's page in its place",
    new Response("<p>", { headers: { "content-type": "text/html" } }),
  ],
])("%s is not fetched", async (_, response) => {
  asked = () => Promise.resolve(response.clone());
  await expect(downloadMedia(media)).rejects.toMatchObject(failed);
});

test("a device whose store cannot be read cannot keep files", async () => {
  vi.stubGlobal("caches", {
    match: () => Promise.reject(new Error("refused")),
  });
  await expect(downloadMedia(media)).rejects.toMatchObject(cannot);
});

test("a file that cannot be fetched rejects, and no more are started", async () => {
  asked = () => Promise.reject(new TypeError("offline"));
  const progress = vi.fn();
  await expect(downloadMedia(twelve, progress)).rejects.toMatchObject(failed);
  expect(fetched).toHaveLength(4);
  expect(progress).not.toHaveBeenCalled();
});

test("what is under way when one fails is finished and counted first", async () => {
  asked = (url) => {
    if (url.endsWith("/0.mp4")) return Promise.reject(new TypeError("offline"));
    store.add(url);
    return Promise.resolve(new Response("sound"));
  };
  const progress = vi.fn();
  await expect(downloadMedia(twelve, progress)).rejects.toMatchObject(failed);
  expect(fetched).toHaveLength(4);
  expect(progress.mock.calls).toEqual([
    [1, 12],
    [2, 12],
    [3, 12],
  ]);
});

test("a file written a little after its answer is waited for", async () => {
  vi.useFakeTimers();
  asked = (url) => {
    setTimeout(() => store.add(url), 250);
    return Promise.resolve(new Response("sound"));
  };
  const all = downloadMedia(media);
  await vi.advanceTimersByTimeAsync(1_000);
  await all;
});

test("a file that is fetched and never kept rejects", async () => {
  vi.useFakeTimers();
  lost = (url) => url.endsWith("2.mp4");
  const all = expect(downloadMedia(media)).rejects.toMatchObject({
    ...cannot,
    message: "/audio/a/2.mp4 could not be stored",
  });
  await vi.advanceTimersByTimeAsync(KEPT_WITHIN_MS + 200);
  await all;
});
