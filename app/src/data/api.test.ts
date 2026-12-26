// The calls to the backend (docs/contracts/api.md), against a stand-in.

import { act } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { api, ApiError } from "./api";
import { signIn } from "./fake-supabase";
import { currentLearner } from "./learner";
import { setUpShell } from "./test-shell";
import { settingProblems } from "./supabase";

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
