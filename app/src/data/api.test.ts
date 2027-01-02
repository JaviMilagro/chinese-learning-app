// The calls to the backend (docs/contracts/api.md), against a stand-in.

import { act } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { api, ApiError, call, NoAnswer, type Args } from "./api";
import { signIn } from "./fake-supabase";
import { currentLearner } from "./learner";
import { setUpShell } from "./test-shell";
import { settingProblems } from "./supabase";
import { heard as noted, wake } from "./wake";

// Routes of every kind the client carries, beside the real one: the server has
// no route with a parameter, a body or an answer yet.
vi.mock("../lib/api-types", async (original) => {
  const types = await original<typeof import("../lib/api-types")>();
  const json = { status: 200, type: "application/json" };
  return {
    ...types,
    ROUTES: {
      ...types.ROUTES,
      "POST /things/{id}/done": json,
      "GET /things": json,
      "POST /things/{id}/finish": json,
      "POST /sound": { status: 200, type: "audio/mpeg" },
    },
  };
});
// What the generated types would say of them.
const any = call as unknown as (
  route: string,
  input?: object,
  limit?: number,
) => Promise<unknown>;

const shell = setUpShell("api");

// The requests the server got, answered by `answer`.
async function server(answer: () => Response | Promise<Response>) {
  vi.stubEnv("VITE_API_URL", "https://api.test/");
  await act(() => signIn(shell.client, shell.me));
  const asked: Request[] = [];
  const supabase = fetch;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) => {
    const request = new Request(input, init);
    if (!request.url.startsWith("https://api.test/"))
      return supabase(input, init);
    asked.push(request);
    return Promise.resolve(answer());
  });
  return asked;
}
const nothing = () => new Response(null, { status: 204 });
const failed = (code: unknown, status: number, resetsAt?: string) => () =>
  Response.json({ error: { code, message: "no", resetsAt } }, { status });

test("a call carries the learner's token and nothing of theirs", async () => {
  const asked = await server(nothing);
  await expect(api.deleteAccount()).resolves.toBeUndefined();
  const [request] = asked;
  expect([request?.method, request?.url]).toEqual([
    "DELETE",
    "https://api.test/account",
  ]);
  const { data } = await shell.client.auth.getSession();
  expect(request?.headers.get("authorization")).toBe(
    `Bearer ${data.session?.access_token ?? ""}`,
  );
  expect(await request?.text()).toBe("");
  // Or a 204 from wherever it led would say the account is gone.
  expect(request?.redirect).toBe("error");
});

test("one time limit holds for the token and the request together", async () => {
  const asked = await server(nothing);
  const limit = new AbortController();
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValueOnce(limit.signal);
  const getSession = shell.client.auth.getSession.bind(shell.client.auth);
  let setBefore: number | undefined;
  vi.spyOn(shell.client.auth, "getSession").mockImplementation(() => {
    setBefore ??= timeout.mock.calls.length;
    return getSession();
  });
  await api.deleteAccount();
  expect(timeout.mock.calls[0]).toEqual([15_000]);
  expect(setBefore).toBeGreaterThan(0);
  limit.abort();
  expect(asked[0]?.signal.aborted).toBe(true);
});

test.each([
  ["the server's", failed("not_signed_in", 401), "not_signed_in"],
  [
    "a cap's",
    failed("cap_reached", 429, "2026-03-02T00:00:00Z"),
    "cap_reached",
  ],
  ["a code it lacks", failed("teapot", 418), "provider_unavailable"],
  ["a code that is no text", failed(404, 404), "provider_unavailable"],
  [
    "a proxy's",
    () => new Response("bad", { status: 502 }),
    "provider_unavailable",
  ],
  ["a portal's page", () => new Response("<html>"), "provider_unavailable"],
  [
    "no answer",
    () => Promise.reject(new TypeError("offline")),
    "provider_unavailable",
  ],
])("an error, %s, is told by its code", async (_, answer, code) => {
  await server(answer);
  const call = api.deleteAccount();
  await expect(call).rejects.toBeInstanceOf(ApiError);
  await expect(call).rejects.toMatchObject({ code });
});

test("a cap says when it is free again", async () => {
  await server(failed("cap_reached", 429, "2026-03-02T00:00:00Z"));
  await expect(api.deleteAccount()).rejects.toMatchObject({
    resetsAt: "2026-03-02T00:00:00Z",
  });
});

test.each([12_345, { a: 1 }, "not a date", null])(
  "a time that is none, %j, is not passed on",
  async (resetsAt) => {
    await server(() =>
      Response.json(
        { error: { code: "cap_reached", resetsAt } },
        { status: 429 },
      ),
    );
    await expect(api.deleteAccount()).rejects.toMatchObject({
      code: "cap_reached",
      resetsAt: undefined,
    });
  },
);

test("with no server set, nothing is asked", async () => {
  const asked = await server(nothing);
  vi.stubEnv("VITE_API_URL", "");
  await expect(api.deleteAccount()).rejects.toMatchObject({
    code: "provider_unavailable",
  });
  expect(asked).toEqual([]);
});

test("nobody signed in is said before anything is asked", async () => {
  const asked = await server(nothing);
  await act(() => shell.client.auth.signOut());
  await expect(api.deleteAccount()).rejects.toMatchObject({
    code: "not_signed_in",
  });
  expect(asked).toEqual([]);
});

test("a token that cannot be renewed is the connection's fault", async () => {
  const asked = await server(nothing);
  await currentLearner();
  vi.spyOn(shell.client.auth, "getSession").mockResolvedValue({
    data: { session: null },
    error: null,
  });
  await expect(api.deleteAccount()).rejects.toMatchObject({
    code: "provider_unavailable",
  });
  expect(asked).toEqual([]);
});

test.each([
  ["http://localhost:8000", true],
  ["https://api.example/", true],
  ["http://api.example", false],
  ["https://api.example/v1", false],
  ["https://api.example//", false],
  ["https://api.example?x=1", false],
  ["https://api.example#f", false],
  ["https://u:p@api.example", false],
])("the address %s is taken: %j", (url, taken) => {
  vi.stubEnv("VITE_API_URL", url);
  expect(settingProblems().length === 0).toBe(taken);
});

test("a path and a body are sent, and the answer read", async () => {
  const asked = await server(() =>
    Response.json(
      { saved: true },
      {
        headers: { "content-type": "application/json; charset=utf-8" },
      },
    ),
  );
  await expect(
    any("POST /things/{id}/done", {
      path: { id: "a/b ?#..%2e" },
      body: { text: "你好" },
    }),
  ).resolves.toEqual({ saved: true });
  const [request] = asked;
  expect(request?.url).toBe(
    "https://api.test/things/a%2Fb%20%3F%23..%252e/done",
  );
  expect(request?.headers.get("content-type")).toBe("application/json");
  expect(await request?.json()).toEqual({ text: "你好" });
});

test("a call with no body names no content type", async () => {
  const asked = await server(() => Response.json([]));
  await any("GET /things");
  expect(asked[0]?.url).toBe("https://api.test/things");
  expect(asked[0]?.headers.has("content-type")).toBe(false);
});

test.each(["", ".", "..", "\ud800", undefined])(
  "a path value %j is refused, and nothing is asked",
  async (id) => {
    const asked = await server(nothing);
    const refused = any("POST /things/{id}/finish", { path: { id } });
    await expect(refused).rejects.toBeInstanceOf(ApiError);
    await expect(refused).rejects.toMatchObject({ code: "invalid" });
    expect(asked).toEqual([]);
  },
);

test("a file is answered as it came", async () => {
  await server(
    () => new Response("ID3", { headers: { "content-type": "audio/mpeg" } }),
  );
  const file = (await any("POST /sound")) as Blob;
  expect([file.type, await file.text()]).toEqual(["audio/mpeg", "ID3"]);
});

const page = (type: string) => () =>
  new Response("<html>", { headers: { "content-type": type } });

test.each([
  ["GET /things", "a portal's page", page("text/html")],
  ["POST /sound", "a portal's page", page("text/html")],
  ["GET /things", "a broken answer", page("application/json")],
  ["GET /things", "another success", nothing],
])("%s answered with %s is no answer", async (route, _, answer) => {
  await server(answer);
  await expect(any(route)).rejects.toMatchObject({
    code: "provider_unavailable",
  });
});

test("a route that takes longer has its own time limit", async () => {
  await server(nothing);
  const timeout = vi.spyOn(AbortSignal, "timeout");
  await call("DELETE /account", {}, 60_000);
  expect(timeout.mock.calls[0]).toEqual([60_000]);
});

// What the compiler takes and refuses: `npm run typecheck` is the test.
export function typed() {
  const takes =
    <I>() =>
    (...args: Args<I>) =>
      args;
  const needed = takes<{ path: { id: string } }>();
  const mayBeLeftOut = takes<{ body?: { text: string } }>();
  needed({ path: { id: "a" } }, 60_000);
  mayBeLeftOut();
  mayBeLeftOut({ body: { text: "a" } });
  // @ts-expect-error: what the route needs cannot be left out.
  needed();
  // @ts-expect-error: a time limit is not the input.
  mayBeLeftOut(60_000);
  // @ts-expect-error: a route without input is sent nothing.
  void call("DELETE /account", { body: { x: 1 } });
  // @ts-expect-error: nor is a time limit taken for its input.
  void call("DELETE /account", 60_000);
}

test("a file is sent as it is, with its own type", async () => {
  await server(nothing);
  // A jsdom Blob cannot go into a Request here: what fetch is given is read.
  const sent: (RequestInit | undefined)[] = [];
  vi.stubGlobal("fetch", (_: string, init?: RequestInit) => {
    sent.push(init);
    return Promise.resolve(Response.json({ text: "", uncertain: [] }));
  });
  const body = new Blob(["sound"], { type: "audio/webm" });
  // Typed by the server's OpenAPI: a route that named no body would not compile.
  await call("POST /speaking/transcribe", { body });
  expect(sent[0]?.body).toBe(body);
  expect(sent[0]?.headers).toMatchObject({ "content-type": "audio/webm" });
});

const recording = new Blob(["sound"], { type: "audio/webm" });
const heard = () => Response.json({ text: "好", uncertain: [] });
const never = () => new Promise<Response>(() => {});

// As `server`, for a file: what fetch was given, since a Request cannot be made
// of this environment's Blob.
async function hearing(answer: () => Response | Promise<Response>) {
  await server(nothing);
  const asked: { url: string; init: RequestInit }[] = [];
  const rest = fetch;
  vi.stubGlobal("fetch", (input: RequestInfo, init: RequestInit = {}) => {
    if (typeof input !== "string" || !input.startsWith("https://api.test/"))
      return rest(input, init);
    asked.push({ url: input, init });
    return Promise.resolve(answer());
  });
  return asked;
}

test("a recording goes as the file it is, under its own type", async () => {
  const asked = await hearing(heard);
  const { signal } = new AbortController();
  await expect(api.transcribe(recording, signal)).resolves.toEqual({
    text: "好",
    uncertain: [],
  });
  const [request] = asked;
  expect([request?.init.method, request?.url]).toEqual([
    "POST",
    "https://api.test/speaking/transcribe",
  ]);
  expect(request?.init.headers).toMatchObject({ "content-type": "audio/webm" });
  expect(request?.init.body).toBe(recording);
});

test("a caller that gives up stops the request, or sends none", async () => {
  const asked = await hearing(never);
  const caller = new AbortController();
  void api.transcribe(recording, caller.signal).catch(() => {});
  await vi.waitFor(() => {
    expect(asked).toHaveLength(1);
  });
  caller.abort();
  expect(asked[0]?.init.signal?.aborted).toBe(true);
  await expect(api.transcribe(recording, caller.signal)).rejects.toBeInstanceOf(
    ApiError,
  );
  expect(asked).toHaveLength(1);
});

test("a recording is given up after 60 seconds, and not before", async () => {
  const asked = await hearing(never);
  vi.useFakeTimers();
  void api.transcribe(recording, new AbortController().signal).catch(() => {});
  await vi.advanceTimersByTimeAsync(59_999);
  expect(asked[0]?.init.signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(asked[0]?.init.signal?.aborted).toBe(true);
  vi.useRealTimers();
});

test("an answered recording leaves no timer and no listener", async () => {
  await hearing(heard);
  const caller = new AbortController();
  const removed = vi.spyOn(caller.signal, "removeEventListener");
  vi.useFakeTimers();
  await api.transcribe(recording, caller.signal);
  expect(vi.getTimerCount()).toBe(0);
  expect(removed).toHaveBeenCalledWith("abort", expect.any(Function));
  vi.useRealTimers();
});

test.each([
  null,
  {},
  { text: 1, uncertain: [] },
  { text: "好", uncertain: "好" },
])("an answer of words that are none, %j, is a failed send", async (body) => {
  await hearing(() => Response.json(body));
  await expect(
    api.transcribe(recording, new AbortController().signal),
  ).rejects.toMatchObject({ code: "provider_unavailable" });
});

const attempt = { level: 3, setId: "hsk3-1", answers: [] };
const made = {
  takeaway: "",
  grammarUsed: [],
  fixes: [],
  practicePhrases: [],
  words: [],
  partChecks: [1, 2, 3].map((part) => ({ part, state: "done", note: "" })),
};
const word = { word: "茶", pinyin: "chá", level: 1, meanings: ["tea"] };

test("an attempt goes for feedback, and may take two minutes", async () => {
  const asked = await server(() => Response.json(made));
  const { signal } = new AbortController();
  await expect(api.speakingFeedback(attempt, signal)).resolves.toEqual(made);
  const [request] = asked;
  expect([request?.method, request?.url]).toEqual([
    "POST",
    "https://api.test/speaking/feedback",
  ]);
  expect(await request?.json()).toEqual(attempt);
});

test("a feedback is given up after 120 seconds, and not before", async () => {
  const asked = await server(never);
  vi.useFakeTimers();
  void api
    .speakingFeedback(attempt, new AbortController().signal)
    .catch(() => {});
  await vi.advanceTimersByTimeAsync(119_999);
  expect(asked[0]?.signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(asked[0]?.signal.aborted).toBe(true);
  vi.useRealTimers();
});

test.each([
  null,
  {},
  { ...made, takeaway: 1 },
  { ...made, partChecks: "" },
  { ...made, partChecks: [] },
  ...[{ part: "1" }, { state: 1 }, { note: null }].map((wrong) => ({
    ...made,
    partChecks: made.partChecks.map((check) => ({ ...check, ...wrong })),
  })),
  { ...made, fixes: [null] },
  { ...made, words: [{ word: "茶" }] },
  { ...made, words: [{ ...word, level: 9 }] },
])("a feedback that is none, %j, is a failure", async (body) => {
  await server(() => Response.json(body));
  await expect(
    api.speakingFeedback(attempt, new AbortController().signal),
  ).rejects.toMatchObject({ code: "provider_unavailable" });
});

const talked = {
  takeaway: "",
  grammarUsed: [],
  fixes: [],
  practicePhrases: [],
  words: [],
  topic: null,
  level: 3,
  durationSeconds: 90,
};
const finish = () => api.finishTalk("t", { conversationId: null, turns: [] });

test("a talk's finish may take 120 seconds", async () => {
  await server(() => Response.json({ feedback: null, reason: "too_short" }));
  const timeout = vi.spyOn(AbortSignal, "timeout");
  await finish();
  expect(timeout.mock.calls).toEqual([[120_000]]);
});

test.each([
  { feedback: talked },
  { feedback: { ...talked, topic: { title: "t", zh: "话", pinyin: "huà" } } },
  { feedback: null, reason: "too_short" },
  { feedback: null, reason: "cap_reached" },
])("a finished talk, %j, is answered as it is", async (body) => {
  await server(() => Response.json(body));
  await expect(finish()).resolves.toEqual(body);
});

test.each([
  null,
  {},
  { feedback: null },
  { feedback: null, reason: "other" },
  { feedback: { ...talked, fixes: null } },
  { feedback: { ...talked, level: 0 } },
  { feedback: { ...talked, durationSeconds: "90" } },
  { feedback: { ...talked, topic: { title: "t" } } },
])("a finished talk that is none, %j, is a failure", async (body) => {
  await server(() => Response.json(body));
  await expect(finish()).rejects.toMatchObject({
    code: "provider_unavailable",
  });
});

// docs/contracts/app.md, A server that sleeps. Last in the file: the app has set
// out to wake a server from here on.
async function sleeping() {
  let wakeUp: (up: Response) => void = () => undefined;
  const health = new Promise<Response>((done) => {
    wakeUp = done;
  });
  const asked: Request[] = await server(() =>
    asked.at(-1)?.url.endsWith("/health") ? health : nothing(),
  );
  const sent = () =>
    asked.map(({ method, url }) => `${method} ${new URL(url).pathname}`);
  return {
    sent,
    answer: () => {
      wakeUp(Response.json({ ok: true, open: [] }));
    },
  };
}
// The server asked, and not heard from lately.
const asleep = async () => {
  const stand = await sleeping();
  void wake("https://api.test");
  noted(false);
  return stand;
};
const pause = () => new Promise((later) => setTimeout(later, 20));

test("a call waits for a server that sleeps, and is then sent once", async () => {
  const { sent, answer } = await asleep();
  const done = api.deleteAccount();
  await pause();
  expect(sent()).toEqual(["GET /health"]);
  answer();
  await expect(done).resolves.toBeUndefined();
  expect(sent()).toEqual(["GET /health", "DELETE /account"]);
});

test("what waited is not sent for a learner who has since signed in", async () => {
  const { sent, answer } = await asleep();
  const done = api.deleteAccount();
  const refused = expect(done).rejects.toMatchObject({ code: "not_signed_in" });
  await act(() => signIn(shell.client, `${shell.me}-other`));
  answer();
  await refused;
  expect(sent()).toEqual(["GET /health"]);
});

test("a wait that is given up sends nothing", async () => {
  const { sent, answer } = await asleep();
  const giveUp = new AbortController();
  const done = api.transcribe(new Blob(["x"]), giveUp.signal);
  giveUp.abort();
  await expect(done).rejects.toMatchObject({ code: "provider_unavailable" });
  answer();
  await pause();
  expect(sent()).toEqual(["GET /health"]);
});

test("a server that cannot be woken is no answer, and nothing is sent", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const asked = await server(() => Promise.reject(new TypeError("offline")));
  void wake("https://api.test");
  noted(false);
  await expect(api.deleteAccount()).rejects.toBeInstanceOf(NoAnswer);
  expect(asked.map(({ method }) => method)).not.toContain("DELETE");
});

test("a server that does not sleep is asked at once, and down it fails at once", async () => {
  vi.stubEnv("VITE_SERVER_SLEEPS", "");
  const asked = await server(() => Promise.reject(new TypeError("refused")));
  noted(false);
  await expect(api.deleteAccount()).rejects.toMatchObject({
    code: "provider_unavailable",
  });
  expect(asked.map(({ method }) => method)).toEqual(["DELETE"]);
});

test("after a call that got no answer, the next one asks first", async () => {
  const asked = await server(() => {
    const url = asked.at(-1)?.url ?? "";
    if (url.endsWith("/health")) return Response.json({ ok: true, open: [] });
    return asked.length === 2
      ? Promise.reject(new TypeError("lost"))
      : nothing();
  });
  await wake("https://api.test");
  await expect(api.deleteAccount()).rejects.toBeInstanceOf(ApiError);
  await api.deleteAccount();
  expect(asked.map(({ method }) => method)).toEqual([
    "GET",
    "DELETE",
    "GET",
    "DELETE",
  ]);
});

test("an answer that is an error is an answer: the server is awake", async () => {
  const asked = await server(() =>
    asked.at(-1)?.url.endsWith("/health")
      ? Response.json({ ok: true, open: [] })
      : failed("not_available", 503)(),
  );
  const now = Date.now();
  const time = vi.spyOn(Date, "now").mockReturnValue(now);
  await wake("https://api.test");
  // Each call is within the 14 minutes of the last, and the third is not of the
  // asking.
  for (const minutes of [10, 20]) {
    time.mockReturnValue(now + minutes * 60_000);
    await expect(api.deleteAccount()).rejects.toBeInstanceOf(ApiError);
  }
  expect(asked.map(({ method }) => method)).toEqual([
    "GET",
    "DELETE",
    "DELETE",
  ]);
});
