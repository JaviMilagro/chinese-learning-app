// The chime at the end of a game's round (docs/vocabulary.md 5.7).

import { afterEach, expect, test, vi } from "vitest";

const starts: number[] = [];
let made = 0;

class FakeContext {
  currentTime = 1;
  destination = {};
  constructor() {
    made++;
  }
  resume = () => Promise.reject(new Error("no tap"));
  createOscillator = () => ({
    frequency: { value: 0 },
    connect: (gain: { connect: () => void }) => gain,
    start: (at: number) => starts.push(at),
    stop: () => undefined,
  });
  createGain = () => ({
    gain: {
      setValueAtTime: () => undefined,
      exponentialRampToValueAtTime: () => undefined,
    },
    connect: () => undefined,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

test("two notes, one after the other, from one context", async () => {
  vi.stubGlobal("AudioContext", FakeContext);
  const { chime } = await import("./chime");
  chime();
  chime();
  expect(made).toBe(1);
  expect(starts).toHaveLength(4);
  expect(starts[1]).toBeGreaterThan(starts[0] ?? 0);
});

test("a browser without it stays quiet", async () => {
  vi.stubGlobal("AudioContext", undefined);
  const { chime } = await import("./chime");
  expect(chime).not.toThrow();
});
