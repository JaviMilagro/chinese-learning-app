// @vitest-environment node
// docs/contracts/app.md, Offline start: the worker's rules, run with stand-ins
// for the browser. What needs a real one is in e2e/offline.spec.ts.

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test, vi } from "vitest";
import {
  CLIP_LIMIT_MS,
  CLIP_TYPE,
  GIVE_UP_MESSAGE,
  IMAGE_TYPE,
  STARTED_MESSAGE,
  TAKE_OVER_WITHIN_MS,
  UPDATE_MESSAGE,
} from "../src/lib/config";

const SOURCE = ["./range.js", "./worker.js"]
  .map((name) => readFileSync(new URL(name, import.meta.url), "utf8"))
  .join("")
  .replaceAll(/^export /gm, "");
const ORIGIN = "https://app.test";
const ENTRY = "/assets/index-a.js";
const FILES = ["/", ENTRY, "/licenses/font.txt"];
const PAGE = `<script type="module" src="${ENTRY}"></script>`;

const served = (type: string, body = "", status = 200) =>
  new Response(body, { status, headers: { "content-type": type } });
const good = (path: string) => {
  // A request passed on as it is comes here too.
  if (/^\/audio\//.test(path)) return served("audio/mp4", "0123");
  return path === "/" ? served("text/html", PAGE) : served("text/javascript");
};

// A server may watch for the download being given up.
const usual: (path: string, signal?: AbortSignal) => Response = good;

// The worker, with the stores named at the start and what the server says.
function worker(
  { server = usual, names = [] as string[], full = false, files = FILES } = {},
  { asked = [] as string[], matched = [] as unknown[] } = {},
  // The pages that are open, whether the worker was told to hurry, and the
  // stores whose page says its version was in charge.
  { tabs = 0, hurried = vi.fn(), ran = new Set<string>() } = {},
) {
  const stores = new Map(names.map((name) => [name, new Set<string>()]));
  const open = (name: string) => {
    const held = stores.get(name) ?? new Set<string>();
    stores.set(name, held);
    return Promise.resolve({
      put: (path: string, response?: Response) => {
        if (full)
          return Promise.reject(new DOMException("", "QuotaExceededError"));
        if (response?.headers.has("x-ran")) ran.add(name);
        return Promise.resolve(void held.add(path));
      },
      match: () => Promise.resolve(undefined),
      keys: () => Promise.resolve([...held]),
    });
  };
  const listeners: Record<string, (event: object) => void> = {};
  runInNewContext(
    `const VERSION = "v1"; const CLIPS = "c1"; const IMAGES = "i1";
     const ENTRY = "${ENTRY}";
     const FILES = ${JSON.stringify(files)};
     const CLIP_LIMIT_MS = ${String(CLIP_LIMIT_MS)};
     const CLIP_TYPE = ${String(CLIP_TYPE)};
     const IMAGE_TYPE = ${String(IMAGE_TYPE)};
     const UPDATE_MESSAGE = ${JSON.stringify(UPDATE_MESSAGE)};
     const GIVE_UP_MESSAGE = ${JSON.stringify(GIVE_UP_MESSAGE)};
     const STARTED_MESSAGE = ${JSON.stringify(STARTED_MESSAGE)};
     const TAKE_OVER_WITHIN_MS = ${String(TAKE_OVER_WITHIN_MS)};\n${SOURCE}`,
    {
      URL,
      Response,
      Headers,
      TransformStream,
      AbortSignal,
      AbortController,
      Date,
      crypto: { randomUUID: () => "new" },
      fetch: (
        path: string,
        options?: { cache?: string; signal?: AbortSignal },
      ) => {
        asked.push(`${path} ${options?.cache ?? ""}`);
        // As a real one: given up, it fails.
        const signal = options?.signal;
        return new Promise((done, failed) => {
          const stop = () => {
            failed(new DOMException("", "AbortError"));
          };
          if (signal?.aborted) stop();
          signal?.addEventListener("abort", stop);
          Promise.resolve(server(path, signal)).then(done, failed);
        });
      },
      caches: {
        open,
        keys: () => Promise.resolve([...stores.keys()]),
        delete: (name: string) => Promise.resolve(stores.delete(name)),
        match: (path: string, options: { cacheName?: string }) => {
          matched.push(options);
          const held = options.cacheName
            ? stores.get(options.cacheName)?.has(path)
            : [...stores.values()].some((store) => store.has(path));
          const found = held ? good(path) : undefined;
          if (ran.has(options.cacheName ?? "")) found?.headers.set("x-ran", "");
          return Promise.resolve(found);
        },
      },
      self: {
        location: { origin: ORIGIN },
        clients: {
          claim: () => Promise.resolve(),
          // A page the worker does not hold, as after a hard reload, is
          // counted only when asked for.
          matchAll: (of?: { includeUncontrolled: boolean }) =>
            Promise.resolve(
              Array.from({ length: of?.includeUncontrolled ? tabs : 0 }),
            ),
        },
        skipWaiting: hurried,
        addEventListener: (type: string, listener: (e: object) => void) => {
          listeners[type] = listener;
        },
      },
    },
  );
  // Sends the event, and waits for what the worker asked to be waited for.
  const held: Promise<unknown>[] = [];
  const send = async (type: string, event: object = {}) => {
    held.length = 0;
    const hold = (promise: Promise<unknown>) => {
      held.push(promise);
    };
    listeners[type]?.({ ...event, waitUntil: hold, respondWith: hold });
    const answered = held.length > 0;
    // The answer, and what is asked to be waited for after it.
    for (const promise of held) await promise;
    return answered;
  };
  // The answer to the last event.
  const answer = () => held[0] as Promise<Response>;
  return { send, answer, stores, open };
}

test.each([
  ["GET", "cors", ENTRY, true],
  ["GET", "cors", `${ENTRY}?v=2`, false],
  ["POST", "cors", ENTRY, false],
  ["GET", "cors", `https://other.test${ENTRY}`, false],
  ["GET", "cors", "/rest/v1/profiles", false],
  ["GET", "navigate", "/vocabulary?tab=saved", true],
  ["GET", "navigate", "/sign-in", true],
  ["GET", "navigate", "/sign-in?token_hash=abc", false],
  ["GET", "navigate", "/?code=abc", false],
  ["GET", "navigate", "/?error=access_denied", false],
  ["GET", "navigate", "/audio/r11/a.mp4", false],
  ["GET", "navigate", "/images/a.webp", false],
  ["GET", "navigate", "https://other.test/", false],
])("%s %s %s is answered from the store: %j", async (...given) => {
  const [method, mode, address, answered] = given;
  const matched: unknown[] = [];
  const { send } = worker({ names: ["app-v1-a"] }, { matched });
  const url = new URL(address, ORIGIN).href;
  expect(await send("fetch", { request: { method, mode, url } })).toBe(
    answered,
  );
  if (answered)
    expect(matched).toEqual([{ cacheName: "app-v1-a", ignoreVary: true }]);
});

// Cloudflare Pages sends /licenses/packages.html on to the address without.
test.each(["/licenses/packages.html", "/licenses/packages"])(
  "%s is the notices' stored page, not the app's",
  async (path) => {
    const { send, answer } = worker({
      files: [...FILES, "/licenses/packages.html"],
    });
    await send("install");
    const url = `${ORIGIN}${path}`;
    await send("fetch", { request: { method: "GET", mode: "navigate", url } });
    expect((await answer()).headers.get("content-type")).toBe(
      "text/javascript",
    );
  },
);

test("an install stores every file, unhashed ones asked anew", async () => {
  const asked: string[] = [];
  const { send, stores } = worker({}, { asked });
  await send("install");
  expect([...(stores.get("app-v1-new") ?? [])].sort()).toEqual(
    [...FILES].sort(),
  );
  // The page last: a store that has it is full.
  expect(asked.at(-1)).toBe("/ reload");
  expect(asked.sort()).toEqual([
    "/ reload",
    `${ENTRY} default`,
    "/licenses/font.txt reload",
  ]);
});

// docs/contracts/app.md, Offline start: a new version does not download again
// what did not change, the strokes among it.
test("a hashed file an earlier version stored is not asked for again", async () => {
  const asked: string[] = [];
  const { send, stores, open } = worker({ names: ["app-v0-a"] }, { asked });
  await (await open("app-v0-a")).put(ENTRY);
  await (await open("app-v0-a")).put("/licenses/font.txt");
  await (await open("app-v0-a")).put("/");
  await send("install");
  expect(asked).toEqual(["/licenses/font.txt reload", "/ reload"]);
  expect([...(stores.get("app-v1-new") ?? [])]).toContain(ENTRY);
});

const redirected = () =>
  Object.defineProperty(served("text/html", PAGE), "redirected", {
    value: true,
  });
test.each([
  ["is not there", ENTRY, () => served("text/javascript", "", 404)],
  ["is the app's page instead", ENTRY, () => served("text/html", PAGE)],
  ["is a page of something else", "/", () => served("text/html", "<p>Down")],
  ["was redirected", "/", redirected],
  [
    "is a newer version's page",
    "/",
    () => served("text/html", `${PAGE}<link href="/assets/new.css">`),
  ],
])("nothing is stored when a file %s", async (_, path, wrong) => {
  const { send, stores, open } = worker({
    server: (asked) => (asked === path ? wrong() : good(asked)),
    names: ["app-v1-running"],
  });
  await (await open("app-v1-running")).put("/");
  await expect(send("install")).rejects.toThrow();
  expect([...stores.keys()]).toEqual(["app-v1-running"]);
});

// A page of the build beside the app's: the licence notices.
test.each([
  ['<meta name="file" content="/licenses/packages.html">', true],
  [PAGE, false],
  ["<p>Down", false],
])("a .html file that reads %s is stored: %j", async (body, stored) => {
  const server = (path: string) =>
    path === "/licenses/packages.html"
      ? Object.defineProperty(served("text/html", body), "redirected", {
          value: true,
        })
      : good(path);
  const { send, stores } = worker({
    server,
    files: [...FILES, "/licenses/packages.html"],
  });
  if (stored) {
    await send("install");
    expect(stores.get("app-v1-new")).toContain("/licenses/packages.html");
  } else {
    await expect(send("install")).rejects.toThrow("could not be stored");
    expect([...stores.keys()]).toEqual([]);
  }
});

test("an install first deletes what one cut short left behind", async () => {
  const { send, stores, open } = worker({
    names: ["app-v0-full", "app-v0-part", "clips-c1", "other"],
  });
  await (await open("app-v0-full")).put("/");
  await (await open("app-v0-part")).put(ENTRY);
  await send("install");
  expect([...stores.keys()]).toEqual([
    "app-v0-full",
    "clips-c1",
    "other",
    "app-v1-new",
  ]);
});

test("taking over deletes the app's older stores, and nothing else", async () => {
  const { send, stores, open } = worker({
    names: [
      "app-v0-a",
      "clips-c0",
      "clips-c1",
      "images-i0",
      "images-i1",
      "other",
      "app-v1-b",
      "app-v2-c",
    ],
  });
  const mine = await open("app-v1-b");
  for (const file of FILES) await mine.put(file);
  await send("activate");
  expect([...stores.keys()]).toEqual([
    "clips-c1",
    "images-i1",
    "other",
    "app-v1-b",
    "app-v2-c",
  ]);
});

test("a version taking over goes by its full store, not a later part one", async () => {
  const names = ["app-v0-a", "app-v1-full", "app-v2-b", "app-v1-part"];
  const { send, stores, open } = worker({ names });
  const full = await open("app-v1-full");
  for (const file of FILES) await full.put(file);
  await (await open("app-v1-part")).put(ENTRY);
  await send("activate");
  expect([...stores.keys()]).toEqual(names.slice(1));
});

test("a file is looked for in every store of the version, then asked for", async () => {
  const asked: string[] = [];
  const matched: unknown[] = [];
  const { send, open } = worker(
    { names: ["app-v1-part", "app-v1-full"] },
    { asked, matched },
  );
  await (await open("app-v1-full")).put(ENTRY);
  const request = (path: string) => ({
    method: "GET",
    mode: "cors",
    url: ORIGIN + path,
  });
  await send("fetch", { request: request(ENTRY) });
  expect(matched).toHaveLength(2);
  expect(asked).toEqual([]);
  await send("fetch", { request: request("/licenses/font.txt") });
  expect(asked).toHaveLength(1);
});

const clip = (url: string, range: string | null = null) => ({
  method: "GET",
  mode: "cors",
  url,
  headers: new Headers(range ? { range } : {}),
});

test("another host's audio is left alone", async () => {
  const { send } = worker();
  const url = "https://other.test/audio/r11/a.mp4";
  expect(await send("fetch", { request: clip(url) })).toBe(false);
});

// The range that reaches past the end stops at the last byte.
test("a clip is asked anew, and a long range ends with the file", async () => {
  const asked: string[] = [];
  const server = () => served("audio/mp4", "0123456789");
  const { send, answer } = worker({ server }, { asked });
  const limit = vi.spyOn(AbortSignal, "timeout");
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`, "bytes=4-999");
  await send("fetch", { request });
  const response = await answer();
  expect(asked).toEqual(["/audio/r11/a.mp4 no-cache"]);
  // The build's limit, not one of the worker's own.
  expect(limit).toHaveBeenCalledExactlyOnceWith(CLIP_LIMIT_MS);
  limit.mockRestore();
  expect(response.status).toBe(206);
  expect(response.headers.get("content-range")).toBe("bytes 4-9/10");
  expect(await response.text()).toBe("456789");
});

test.each([
  ["", []],
  ["clip", ["/audio/r11/a.mp4"]],
])("an answer of %j leaves the store holding %j", async (body, held) => {
  const { send, stores } = worker({
    server: () => served("audio/mp4", body),
  });
  await send("fetch", { request: clip(`${ORIGIN}/audio/r11/a.mp4`) });
  expect([...(stores.get("clips-c1") ?? [])]).toEqual(held);
});

// docs/contracts/app.md, Offline start: a picture is kept from its first use,
// and the app's page is never kept as one.
test.each([
  ["image/webp", ["/images/a.webp"]],
  ["text/html", []],
])(
  "a picture answered as %s leaves the store holding %j",
  async (type, held) => {
    const { send, stores } = worker({ server: () => served(type, "body") });
    await send("fetch", { request: clip(`${ORIGIN}/images/a.webp`) });
    expect([...(stores.get("images-i1") ?? [])]).toEqual(held);
  },
);

// A file that arrives in two halves, the second when the test says.
function inHalves(length = "10") {
  let finish = (): void => undefined;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("01234"));
      finish = () => {
        controller.enqueue(new TextEncoder().encode("56789"));
        controller.close();
      };
    },
  });
  const headers: Record<string, string> = { "content-type": "audio/mp4" };
  if (length) headers["content-length"] = length;
  return {
    server: () => new Response(body, { headers }),
    finish: () => {
      finish();
    },
  };
}

// docs/contracts/app.md, Recorded audio: the first sound does not wait for the
// whole file.
test.each([
  [null, 200, null, "0123456789"],
  ["bytes=0-", 206, "bytes 0-9/10", "0123456789"],
  ["bytes=3-6", 206, "bytes 3-6/10", "3456"],
  ["bytes=-2", 206, "bytes 8-9/10", "89"],
])(
  "a clip asked with %s is answered while it arrives",
  async (range, status, contentRange, text) => {
    const { server, finish } = inHalves();
    const asked: string[] = [];
    const { send, answer, stores } = worker({ server }, { asked });
    const request = clip(`${ORIGIN}/audio/r11/a.mp4`, range);
    const sent = send("fetch", { request });
    // The answer comes with half of the file still to arrive.
    const response = await vi.waitFor(async () => {
      const found = await answer();
      return found;
    });
    expect(response.status).toBe(status);
    expect(response.headers.get("content-range")).toBe(contentRange);
    expect(response.headers.get("content-length")).toBe(String(text.length));
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(stores.get("clips-c1")?.size ?? 0).toBe(0);
    finish();
    await sent;
    expect(await response.text()).toBe(text);
    expect([...(stores.get("clips-c1") ?? [])]).toEqual(["/audio/r11/a.mp4"]);
    expect(asked).toHaveLength(1);
  },
);

test("those who ask while a clip arrives share its one download", async () => {
  const { server, finish } = inHalves();
  const asked: string[] = [];
  const { send, answer } = worker({ server }, { asked });
  const ask = async (range: string) => {
    const request = clip(`${ORIGIN}/audio/r11/a.mp4`, range);
    const sent = send("fetch", { request });
    const answered = answer();
    return { sent, response: await answered };
  };
  // As Safari does: two bytes first, then the rest.
  const first = await ask("bytes=0-1");
  const second = await ask("bytes=0-9");
  // The first part is all there, so it ends before the rest of the file.
  expect(await first.response.text()).toBe("01");
  finish();
  await Promise.all([first.sent, second.sent]);
  expect(await second.response.text()).toBe("0123456789");
  expect(asked).toHaveLength(1);
});

test("a clip of unknown size is given when it is all there", async () => {
  const { server, finish } = inHalves("");
  const { send, answer } = worker({ server });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`, "bytes=4-");
  const sent = send("fetch", { request });
  finish();
  await sent;
  const response = await answer();
  expect(response.headers.get("content-range")).toBe("bytes 4-9/10");
  expect(await response.text()).toBe("456789");
});

test("a part past the end of an arriving clip is refused", async () => {
  const { server, finish } = inHalves();
  const { send, answer } = worker({ server });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`, "bytes=10-");
  const sent = send("fetch", { request });
  finish();
  await sent;
  expect((await answer()).status).toBe(416);
});

test("a clip cut short is not kept, and is asked for again", async () => {
  const asked: string[] = [];
  const cut = () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.error(new TypeError("cut"));
        },
      }),
      { headers: { "content-type": "audio/mp4", "content-length": "10" } },
    );
  const { send, stores } = worker({ server: cut }, { asked });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`);
  await send("fetch", { request }).catch(() => undefined);
  await send("fetch", { request }).catch(() => undefined);
  expect(stores.get("clips-c1")?.size ?? 0).toBe(0);
  expect(asked).toHaveLength(2);
});

// A part cut out of these would be answered as a clip.
test.each([
  ["a file that is not there", "audio/mp4", 404],
  ["the app's page", "text/html", 200],
  ["a part only", "audio/mp4", 206],
])("%s is passed on as it is, and not kept", async (_, type, status) => {
  const server = () => served(type, "0123456789", status);
  const { send, answer, stores } = worker({ server });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`, "bytes=4-");
  await send("fetch", { request });
  const response = await answer();
  expect(response.status).toBe(status);
  expect(response.headers.get("content-range")).toBeNull();
  expect(await response.text()).toBe("0123456789");
  expect(stores.get("clips-c1")?.size ?? 0).toBe(0);
});

// The length said is the compressed one, not that of the bytes passed on.
test("a compressed clip is given when it is all there", async () => {
  const headers = {
    "content-type": "audio/mp4",
    "content-encoding": "gzip",
    "content-length": "4",
  };
  const server = () => new Response("0123456789", { headers });
  const { send, answer } = worker({ server });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`, "bytes=6-");
  await send("fetch", { request });
  const response = await answer();
  expect(response.headers.get("content-range")).toBe("bytes 6-9/10");
  expect(await response.text()).toBe("6789");
});

test("the worker is held until an arriving clip is kept", async () => {
  const { server, finish } = inHalves();
  const { send, answer } = worker({ server });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`);
  let over = false;
  const sent = send("fetch", { request }).then(() => (over = true));
  await answer();
  await new Promise((resolve) => setTimeout(resolve));
  expect(over).toBe(false);
  finish();
  await sent;
});

test("a part past the end is refused before the rest has arrived", async () => {
  const { server, finish } = inHalves();
  const { send, answer } = worker({ server });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`, "bytes=10-");
  const sent = send("fetch", { request });
  const response = await answer();
  expect(response.status).toBe(416);
  expect(await response.text()).toBe("");
  finish();
  await sent;
});

test("with no room to keep it, a clip is still given", async () => {
  const server = () => served("audio/mp4", "0123456789");
  const { send, answer } = worker({ server, full: true });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`);
  await send("fetch", { request });
  expect(await (await answer()).text()).toBe("0123456789");
});

// docs/contracts/app.md, A new version: only the learner's tap hurries it.
test.each([
  [UPDATE_MESSAGE, 1],
  ["something else", 0],
])("a message of %j hurries the worker %s times", async (data, times) => {
  const hurried = vi.fn();
  const { send } = worker({}, {}, { hurried });
  await send("install");
  await send("activate");
  expect(hurried).not.toHaveBeenCalled();
  await send("message", { data });
  expect(hurried).toHaveBeenCalledTimes(times);
});

// docs/contracts/app.md, A new version: a page of the older version may be open.
test.each([
  [0, ["clips-c1", "app-v1-b"]],
  [1, ["app-v0-a", "clips-c0", "clips-c1", "app-v1-b"]],
])("taking over with %s pages open leaves %j", async (tabs, left) => {
  const names = ["app-v0-a", "clips-c0", "clips-c1", "app-v1-b"];
  const { send, stores, open } = worker({ names }, {}, { tabs });
  const mine = await open("app-v1-b");
  for (const file of FILES) await mine.put(file);
  await send("activate");
  expect([...stores.keys()]).toEqual(left);
});

test.each([
  [1, ["clips-c1", "app-v1-b"]],
  [2, ["app-v0-a", "clips-c0", "clips-c1", "app-v1-b"]],
])(
  "a page that has started with %s pages open leaves %j",
  async (tabs, left) => {
    const names = ["app-v0-a", "clips-c0", "clips-c1", "app-v1-b"];
    const { send, stores, open } = worker({ names }, {}, { tabs });
    const mine = await open("app-v1-b");
    for (const file of FILES) await mine.put(file);
    await send("message", { data: STARTED_MESSAGE });
    expect([...stores.keys()]).toEqual(left);
  },
);

// Or a browser that counts sleeping pages would keep every version.
test("no more than one older version is kept", async () => {
  const names = ["app-v0-a", "clips-b", "app-v0-b", "clips-c0", "app-v1-b"];
  const { send, stores, open } = worker({ names }, {}, { tabs: 5 });
  const mine = await open("app-v1-b");
  for (const file of FILES) await mine.put(file);
  await send("message", { data: STARTED_MESSAGE });
  expect([...stores.keys()]).toEqual(["app-v0-b", "clips-c0", "app-v1-b"]);
});

// A download the server never answers, asked for as a clip or as a file the
// build does not store.
const silent = () => new Promise<Response>(() => undefined);
const unanswered = (asked: string[] = []) =>
  worker({ server: silent as unknown as () => Response }, { asked });

test.each([
  ["a clip", `${ORIGIN}/audio/r11/a.mp4`],
  ["a file not stored", `${ORIGIN}/assets/elevenLabsSdk-a.js`],
])(
  "%s under way is given up when a new version is asked for",
  async (_, url) => {
    const asked: string[] = [];
    const { send, answer } = unanswered(asked);
    const sent = send("fetch", { request: clip(url) });
    const failed = expect(sent).rejects.toThrow();
    const response = expect(answer()).rejects.toThrow();
    // Not before it is under way.
    await vi.waitFor(() => {
      expect(asked).toHaveLength(1);
    });
    await send("message", { data: GIVE_UP_MESSAGE });
    await Promise.all([failed, response]);
  },
);

test("one asked for while the new version takes over is given up too", async () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(1000);
  const { send } = unanswered();
  await send("message", { data: GIVE_UP_MESSAGE });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`);
  await expect(send("fetch", { request })).rejects.toThrow();
  // Had it not taken over, downloads go on as ever.
  now.mockReturnValue(1000 + TAKE_OVER_WITHIN_MS);
  let settled = false;
  void send("fetch", { request }).then(
    () => (settled = true),
    () => (settled = true),
  );
  await new Promise((done) => setTimeout(done, 10));
  expect(settled).toBe(false);
  now.mockRestore();
});

test("an older version's file is answered from its store", async () => {
  const asked: string[] = [];
  const { send, open } = worker({ names: ["app-v0-a", "app-v1-b"] }, { asked });
  await (await open("app-v0-a")).put("/assets/routes-old.js");
  const request = {
    method: "GET",
    mode: "cors",
    url: `${ORIGIN}/assets/routes-old.js`,
  };
  expect(await send("fetch", { request })).toBe(true);
  expect(asked).toEqual([]);
});

// The server has the newer version's recording, or none at all.
test.each([
  ["with no connection", () => Promise.reject(new TypeError("offline"))],
  ["the server no longer has", () => Promise.resolve(good("/"))],
])("an older version's clip %s is still given", async (_, server) => {
  const path = "/audio/r11/a.mp4";
  const { send, answer, open } = worker({
    server: server as unknown as (path: string) => Response,
    names: ["clips-c0"],
  });
  await (await open("clips-c0")).put(path);
  await send("fetch", { request: clip(ORIGIN + path, "bytes=0-1") });
  expect((await answer()).status).toBe(206);
});

test("a clip that was never stored still fails with no connection", async () => {
  const { send } = worker({
    server: () => {
      throw new TypeError("offline");
    },
    names: ["clips-c0"],
  });
  const request = clip(`${ORIGIN}/audio/r11/a.mp4`);
  await expect(send("fetch", { request })).rejects.toThrow("offline");
});

// docs/contracts/app.md, A new version: the store kept is that of the version
// pages were on, not of one that only waited after it.
test.each([
  [["app-v0-a"], ["app-v0-a", "app-v1-b"]],
  [["app-v0-b"], ["app-v0-b", "app-v1-b"]],
  [[], ["app-v0-b", "app-v1-b"]],
])("with %j in charge before, taking over keeps %j", async (was, left) => {
  const names = ["app-v0-a", "app-v0-b", "app-v1-b"];
  const ran = new Set(was);
  const { send, stores, open } = worker({ names }, {}, { tabs: 1, ran });
  for (const name of names) await (await open(name)).put("/");
  await send("activate");
  expect([...stores.keys()]).toEqual(left);
  // Its own is marked, for the one after it.
  expect(ran.has("app-v1-b")).toBe(true);
});

test("a take over goes on where there is no room to mark the store", async () => {
  const { send, stores, open } = worker({ names: ["app-v1-b"], full: true });
  await open("app-v1-b");
  stores.get("app-v1-b")?.add("/");
  await send("activate");
  expect([...stores.keys()]).toEqual(["app-v1-b"]);
});

test("a file not stored is given up while its body still arrives", async () => {
  // The headers are here, and nothing after them.
  const server = (_: string, signal?: AbortSignal) =>
    new Response(
      new ReadableStream({
        start(body) {
          signal?.addEventListener("abort", () => {
            body.error(new DOMException("", "AbortError"));
          });
        },
      }),
    );
  const { send, answer } = worker({ server });
  const url = `${ORIGIN}/assets/elevenLabsSdk-a.js`;
  await send("fetch", { request: clip(url) });
  const read = expect((await answer()).text()).rejects.toThrow();
  await send("message", { data: GIVE_UP_MESSAGE });
  await read;
});

// docs/contracts/app.md, Recorded audio.
test("a clip that never answers is given up at its limit", async () => {
  const limit = new AbortController();
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(limit.signal);
  const asked: string[] = [];
  const { send } = unanswered(asked);
  const sent = send("fetch", { request: clip(`${ORIGIN}/audio/r11/a.mp4`) });
  const failed = expect(sent).rejects.toThrow();
  await vi.waitFor(() => {
    expect(asked).toHaveLength(1);
  });
  limit.abort();
  await failed;
  timeout.mockRestore();
});
