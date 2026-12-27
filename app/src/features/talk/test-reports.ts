// What a call reports to, for the tests.

import { vi } from "vitest";

export const reports = () => ({
  turn: vi.fn(),
  cut: vi.fn(),
  speaking: vi.fn(),
  tip: vi.fn(),
  help: vi.fn(),
  heard: vi.fn(),
  ended: vi.fn(),
});
