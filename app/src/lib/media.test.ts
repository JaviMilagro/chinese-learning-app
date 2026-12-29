import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CLIP_LIMIT_MS } from "./config";
import {
  clipsKept,
  prefetchImages,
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
let asked: (url: string, signal: AbortSignal) => Promise<Response>;

beforeEach(() => {
  store.clear();
  lost = () => false;
  fetched = [];
  asked = (url) => {
    if (!lost(url)) store.add(url);
    return Promise.resolve(file(url));
  };
  vi.stubGlobal("caches", {
    match: (url: string) =>
      Promise.resolve(store.has(url) ? new Response() : undefined),
  });
  vi.stubGlobal("fetch", (url: string, { signal }: RequestInit) => {
    fetched.push(url);
    return asked(url, signal as AbortSignal);
  });
  vi.stubGlobal("navigator", { serviceWorker: { controller: {} } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const file = (url: string, body: BodyInit = "bytes") =>
  new Response(body, {
    headers: {
      "content-type": url.startsWith("/audio/") ? "audio/mp4" : "image/webp",
    },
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
  vi.useFakeTimers();
  uncontrolled(registration);
  let failure: unknown;
  downloadMedia(media).catch((error: unknown) => {
    failure = error;
  });
  // No time passes.
  await vi.advanceTimersByTimeAsync(0);
  expect(failure).toMatchObject(cannot);
  expect(fetched).toEqual([]);
});

test("a worker that takes the page as it is asked about counts", async () => {
  const takesCharge = uncontrolled(undefined);
  const { serviceWorker } = navigator as unknown as {
    serviceWorker: { getRegistration: () => Promise<object> };
  };
  serviceWorker.getRegistration = () => {
    takesCharge();
    return Promise.resolve({ active: { state: "activated" } });
  };
  await downloadMedia(media);
  expect(fetched).toHaveLength(3);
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

const answer = (status: number, type: string, body = "bytes") =>
  new Response(body, { status, headers: { "content-type": type } });

test.each([
  ["a missing file", answer(404, "audio/mp4")],
  ["the app's page in its place", answer(200, "text/html")],
  ["a file of the wrong type", answer(200, "application/json")],
  ["an empty file", answer(200, "audio/mp4", "")],
  ["a file of no type", new Response(new Uint8Array(1))],
])("%s is not fetched", async (_, response) => {
  asked = () => Promise.resolve(response.clone());
  await expect(
    downloadMedia({ audio: media.audio, images: [] }),
  ).rejects.toMatchObject(failed);
});

test("a body is read to its end, however long that takes", async () => {
  vi.useFakeTimers();
  // The worker keeps a file once all of it has come.
  asked = (url) =>
    Promise.resolve(
      file(
        url,
        new ReadableStream({
          start(body) {
            setTimeout(() => {
              body.enqueue(new Uint8Array(1));
              body.close();
              store.add(url);
            }, KEPT_WITHIN_MS + 1_000);
          },
        }),
      ),
    );
  const all = downloadMedia({ audio: ["a/1.mp4"], images: [] });
  await vi.advanceTimersByTimeAsync(KEPT_WITHIN_MS + 2_000);
  await all;
});

test("a file that never answers is given up", async () => {
  const limit = new AbortController();
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(limit.signal);
  let given: AbortSignal | undefined;
  asked = (_url, signal) => {
    given = signal;
    return new Promise((_, fail) => {
      limit.signal.addEventListener("abort", () => {
        fail(new DOMException("too long", "TimeoutError"));
      });
    });
  };
  const all = expect(
    downloadMedia({ audio: ["a/1.mp4"], images: [] }),
  ).rejects.toMatchObject(failed);
  await vi.waitFor(() => {
    expect(fetched).toHaveLength(1);
  });
  // The fetch was told when to give up.
  expect(given).toBe(limit.signal);
  limit.abort();
  await all;
  expect(timeout).toHaveBeenCalledWith(CLIP_LIMIT_MS);
  timeout.mockRestore();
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
    return Promise.resolve(file(url));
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
    return Promise.resolve(file(url));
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

test("a round's pictures are fetched ahead, each once", async () => {
  const asked: string[] = [];
  vi.stubGlobal("fetch", (url: string) => {
    asked.push(url);
    return Promise.resolve(new Response("x"));
  });
  await prefetchImages(["a.webp", null, undefined, "a.webp", "b.webp"]);
  expect(asked).toEqual(["/images/a.webp", "/images/b.webp"]);
});

test("which clips are on the device, so that they play with no connection", async () => {
  store.add("/audio/a/2.mp4");
  await expect(clipsKept(media.audio)).resolves.toEqual(new Set(["a/2.mp4"]));
});

test("a page that keeps nothing has no clip", async () => {
  // As on a page that is not secure.
  vi.unstubAllGlobals();
  await expect(clipsKept(media.audio)).resolves.toEqual(new Set());
});
