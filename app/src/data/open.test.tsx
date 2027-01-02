// useKnownSections(), against a stand-in server.

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  askAgain,
  useNoAnswer,
  useKnownSections,
  useSpeakingOpen,
  useWaking,
} from "./open";
import { GIVE_UP_MS, PAUSE_MS, SAY_AFTER_MS, TRY_MS } from "./wake";

// Each test starts the app anew: with a server of its own.
let run = 0;
let asked: string[] = [];
let answer: () => Response | Promise<Response>;
const says = (...open: string[]) => {
  answer = () => Response.json({ ok: true, open });
};

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", `https://api${String(++run)}.test/`);
  asked = [];
  vi.stubGlobal("fetch", async (input: RequestInfo, init?: RequestInit) => {
    asked.push(new Request(input, init).url);
    return answer();
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

// With no connection there is nothing to wait for.
const unplugged = () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  answer = () => Promise.reject(new TypeError("Failed to fetch"));
};
const plugged = () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
};

const open = () => renderHook(() => useKnownSections()).result;
// Lets the asking end, however it ends.
const settle = () => act(() => new Promise((done) => setTimeout(done)));

test("not known until the server answers, then kept, and asked once", async () => {
  says("talk", "marking");
  const first = open();
  expect(first.current).toBeUndefined();
  await waitFor(() => {
    expect(first.current).toEqual(["talk", "marking"]);
  });
  expect(open().current).toEqual(["talk", "marking"]);
  await settle();
  expect(asked).toEqual([`https://api${String(run)}.test/health`]);
});

test("the last answer holds without a connection", async () => {
  localStorage.setItem("open-sections", '["speaking"]');
  answer = () => Promise.reject(new TypeError("Failed to fetch"));
  const sections = open();
  expect(sections.current).toEqual(["speaking"]);
  await settle();
  expect(sections.current).toEqual(["speaking"]);
});

test("an answer replaces what was kept, a closed section too", async () => {
  localStorage.setItem("open-sections", '["speaking"]');
  says();
  const sections = open();
  await waitFor(() => {
    expect(sections.current).toEqual([]);
  });
});

test.each([
  ["an error", () => Response.json({ ok: true, open: [] }, { status: 500 })],
  ["a page", () => new Response("<html>Sign in</html>")],
  ["another shape", () => Response.json({ status: "ok" })],
])("%s is no answer", async (_, response) => {
  localStorage.setItem("open-sections", '["talk"]');
  answer = response;
  const sections = open();
  await settle();
  expect(asked).toHaveLength(1);
  expect(sections.current).toEqual(["talk"]);
});

test("a failed read is made again when the connection returns", async () => {
  answer = () => Promise.reject(new TypeError("Failed to fetch"));
  const sections = open();
  await settle();
  says("marking");
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  await waitFor(() => {
    expect(sections.current).toEqual(["marking"]);
  });
  expect(asked).toHaveLength(2);
});

test("a server that never answers a try is given up, and asked again", async () => {
  const limit = new AbortController();
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(limit.signal);
  const sent: (RequestInit | undefined)[] = [];
  vi.stubGlobal("fetch", (_: string, init?: RequestInit) => {
    sent.push(init);
    return new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("aborted", "TimeoutError"));
      });
    });
  });
  open();
  // A redirect could end on another's answer.
  expect(sent[0]?.redirect).toBe("error");
  expect(timeout).toHaveBeenCalledWith(TRY_MS);
  act(() => {
    limit.abort();
  });
  await settle();
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  await settle();
  expect(sent).toHaveLength(2);
});

test("whether speaking can be used is not known before the answer", async () => {
  says("speaking");
  const hsk3 = renderHook(() => useSpeakingOpen(3)).result;
  const hsk2 = renderHook(() => useSpeakingOpen(2)).result;
  expect([hsk3.current, hsk2.current]).toEqual([undefined, false]);
  await waitFor(() => {
    expect(hsk3.current).toBe(true);
  });
  expect(hsk2.current).toBe(false);
});

test("no connection and nothing kept is closed", async () => {
  unplugged();
  const hsk3 = renderHook(() => useSpeakingOpen(3)).result;
  await waitFor(() => {
    expect(hsk3.current).toBe(false);
  });
});

test("with no server set, nothing is asked", async () => {
  vi.stubEnv("VITE_API_URL", "");
  const sections = open();
  await settle();
  expect([sections.current, asked]).toEqual([[], []]);
});

test("no answer and none kept is told apart from closed, and can be asked again", async () => {
  unplugged();
  const noAnswer = renderHook(() => useNoAnswer()).result;
  const sections = open();
  await waitFor(() => {
    expect(noAnswer.current).toBe(true);
  });
  plugged();
  says("talk");
  act(() => {
    askAgain();
  });
  expect(noAnswer.current).toBe(false);
  await waitFor(() => {
    expect(sections.current).toEqual(["talk"]);
  });
  expect(noAnswer.current).toBe(false);
  expect(asked).toHaveLength(2);
});

test("a kept answer is an answer, without a connection too", async () => {
  localStorage.setItem("open-sections", "[]");
  answer = () => Promise.reject(new TypeError("Failed to fetch"));
  const noAnswer = renderHook(() => useNoAnswer()).result;
  open();
  await settle();
  expect(noAnswer.current).toBe(false);
});

// docs/contracts/app.md, A server that sleeps.
test("a server that sleeps is waited for and said, not read as closed", async () => {
  vi.useFakeTimers();
  // The host's own page, then no answer at all, then the server.
  answer = () => new Response("<html>Loading</html>");
  const seen = renderHook(() => ({
    sections: useKnownSections(),
    waking: useWaking(),
    noAnswer: useNoAnswer(),
    speaking: useSpeakingOpen(3),
  })).result;
  const after = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  await after(0);
  expect(seen.current).toEqual({
    sections: undefined,
    waking: true,
    noAnswer: false,
    speaking: true,
  });
  answer = () => Promise.reject(new TypeError("Failed to fetch"));
  await after(60_000);
  expect(seen.current.waking).toBe(true);
  says("talk");
  await after(PAUSE_MS);
  expect(seen.current).toEqual({
    sections: ["talk"],
    waking: false,
    noAnswer: false,
    speaking: false,
  });
});

test("a server that answers at once is never said to be waking", async () => {
  vi.useFakeTimers();
  says("talk");
  const seen = renderHook(() => useWaking()).result;
  await act(() => vi.advanceTimersByTimeAsync(SAY_AFTER_MS * 2));
  expect(seen.current).toBe(false);
  expect(asked).toHaveLength(1);
});

test("the waiting ends, and nothing kept then needs a connection", async () => {
  vi.useFakeTimers();
  answer = () => Promise.reject(new TypeError("Failed to fetch"));
  const seen = renderHook(() => ({
    sections: useKnownSections(),
    noAnswer: useNoAnswer(),
  })).result;
  await act(() => vi.advanceTimersByTimeAsync(GIVE_UP_MS + PAUSE_MS));
  expect(seen.current).toEqual({ sections: [], noAnswer: true });
  const tries = asked.length;
  await act(() => vi.advanceTimersByTimeAsync(GIVE_UP_MS));
  expect(asked).toHaveLength(tries);
});

test("a server that does not sleep is tried once, and down it is said at once", async () => {
  vi.stubEnv("VITE_SERVER_SLEEPS", "");
  answer = () => Promise.reject(new TypeError("Failed to fetch"));
  const seen = renderHook(() => ({
    sections: useKnownSections(),
    noAnswer: useNoAnswer(),
    waking: useWaking(),
  })).result;
  await settle();
  expect(seen.current).toEqual({
    sections: [],
    noAnswer: true,
    waking: false,
  });
  expect(asked).toHaveLength(1);
});

const look = (state: DocumentVisibilityState) => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
};

test("an app away only a while gets no longer to wait", async () => {
  vi.useFakeTimers();
  plugged();
  answer = () => Promise.reject(new TypeError("Failed to fetch"));
  const seen = renderHook(() => useNoAnswer()).result;
  open();
  await act(() => vi.advanceTimersByTimeAsync(9_000));
  look("hidden");
  await act(() => vi.advanceTimersByTimeAsync(1_000));
  look("visible");
  await act(() => vi.advanceTimersByTimeAsync(GIVE_UP_MS + PAUSE_MS - 10_000));
  expect(seen.current).toBe(true);
});

// A locked phone: the time to give up went by without it.
test("the app coming back after a long gap asks once more before giving up", async () => {
  vi.useFakeTimers();
  plugged();
  // The try under way as the phone is locked fails only once it is back.
  let fail: () => void = () => undefined;
  answer = () =>
    new Promise((_, refused) => {
      fail = () => {
        refused(new TypeError("Failed to fetch"));
      };
    });
  const seen = open();
  await act(() => vi.advanceTimersByTimeAsync(0));
  look("hidden");
  vi.setSystemTime(Date.now() + GIVE_UP_MS * 2);
  look("visible");
  says("talk");
  await act(async () => {
    fail();
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
  });
  expect(asked).toHaveLength(2);
  expect(seen.current).toEqual(["talk"]);
});

// docs/contracts/app.md, A server that sleeps.
test("the app coming back to the front asks again, past any cache", async () => {
  unplugged();
  const seen = open();
  await settle();
  expect(seen.current).toEqual([]);
  plugged();
  says("talk");
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const cached: (RequestCache | undefined)[] = [];
  const stand = fetch;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) => {
    cached.push(init?.cache);
    return stand(input, init);
  });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await waitFor(() => {
    expect(seen.current).toEqual(["talk"]);
  });
  expect(cached).toEqual(["no-store"]);
});
