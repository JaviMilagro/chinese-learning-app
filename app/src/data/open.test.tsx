// useOpenSections(), against a stand-in server.

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useOpenSections } from "./open";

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
});

const open = () => renderHook(() => useOpenSections()).result;
// Lets the asking end, however it ends.
const settle = () => act(() => new Promise((done) => setTimeout(done)));

test("closed until the server answers, then kept, and asked once", async () => {
  says("talk", "marking");
  const first = open();
  expect(first.current).toEqual([]);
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

test("with no server set, nothing is asked", async () => {
  vi.stubEnv("VITE_API_URL", "");
  const sections = open();
  await settle();
  expect([sections.current, asked]).toEqual([[], []]);
});
