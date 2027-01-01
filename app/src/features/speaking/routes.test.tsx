// The way into HSK Speaking: its tab and its screen, with and without a set.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { SpeakingSet } from "../../lib/content-types";
import * as audio from "../../lib/audio";
import { fakeMedia, tap } from "../../lib/test-media";
import { secondTap, startFakes, stopFakes, wait } from "./fake-microphone";
import { press, say, SET } from "./fake-practice";
import { SpeakingScreen, SpeakingTab } from "./routes";

const sets = vi.hoisted(() => ({
  read: undefined as SpeakingSet | null | undefined,
  has: false,
  level: 3,
}));
const neverShown = vi.hoisted(() => vi.fn());
vi.mock("../../lib/update", () => ({ useNeverShown: neverShown }));
vi.mock("../../data/api", async (original) => ({
  ...(await original()),
  api: {
    transcribe: () => Promise.resolve({ text: "好", uncertain: [] }),
    speakingFeedback: () =>
      Promise.resolve({
        takeaway: "",
        grammarUsed: [],
        fixes: [],
        practicePhrases: [],
        words: [],
        partChecks: [],
      }),
  },
}));
vi.mock("./sets", () => ({
  hasSet: () => sets.has,
  useSet: () => sets.read,
}));
vi.mock("../../data/functions", async (original) => ({
  ...(await original()),
  useProfile: () => ({ hskLevel: sets.level }),
}));

beforeEach(() => {
  sets.read = undefined;
  sets.has = false;
  sets.level = 3;
  window.history.replaceState({ idx: 0 }, "", "/test");
  vi.spyOn(audio, "prefetchClips").mockResolvedValue();
});
afterEach(() => {
  neverShown.mockClear();
  vi.restoreAllMocks();
  stopFakes();
});

const app = () => (
  <BrowserRouter>
    <Routes>
      <Route
        path="/test"
        element={<SpeakingTab level={3} later={<p>Later</p>} />}
      />
      <Route path="/test/speaking" element={<SpeakingScreen />} />
    </Routes>
  </BrowserRouter>
);
const open = () => render(app());
const says = (text: string | RegExp) => screen.queryByText(text) !== null;
const go = (to: string) => {
  window.history.replaceState({ idx: 0 }, "", to);
};

test("where the app has no set, tab and screen say it comes later", () => {
  const tab = open();
  expect(says("Later")).toBe(true);
  expect(screen.queryByRole("button")).toBeNull();
  tab.unmount();
  go("/test/speaking");
  open();
  expect(says("Coming later")).toBe(true);
});

test("with a set the tab leads to the practice", async () => {
  startFakes();
  sets.has = true;
  sets.read = SET;
  open();
  // The second tap of a double tap opens nothing.
  await secondTap("Practise speaking");
  expect(location.pathname).toBe("/test");
  await tap("Practise speaking");
  await act(() => Promise.resolve());
  expect(location.pathname).toBe("/test/speaking");
  expect(says("Reloading the page loses this practice.")).toBe(true);
});

// Back from a screen of the practice, to the hub's Speaking tab.
const goesBack = async () => {
  await tap("Back to Test Me");
  await vi.waitFor(() => {
    expect(location.pathname + location.search).toBe("/test?tab=speaking");
  });
};

test.each([
  ["without a set", false, undefined, "Coming later"],
  ["being read", true, undefined, "Loading…"],
  ["that failed", true, null, "The practice could not be loaded."],
])("a set %s is said so, and left", async (_, has, read, text) => {
  sets.has = has;
  sets.read = read;
  go("/test/speaking");
  open();
  expect(says(new RegExp(text))).toBe(true);
  await goesBack();
});

test.each([
  ["being read", undefined, false],
  ["that failed", null, true],
  ["that is there", SET, false],
])(
  "a set %s counts as a screen that never showed only if it failed",
  (_, read, never) => {
    sets.has = true;
    sets.read = read;
    go("/test/speaking");
    open();
    expect(neverShown).toHaveBeenLastCalledWith(never);
  },
);

test("the sentences are fetched as the practice opens", () => {
  sets.has = true;
  sets.read = SET;
  go("/test/speaking");
  open();
  expect(audio.prefetchClips).toHaveBeenCalledWith(["rep1.mp4"]);
});

test("another level starts afresh", async () => {
  startFakes();
  sets.has = true;
  sets.read = SET;
  go("/test/speaking");
  const shown = open();
  await tap("Start");
  expect(says("You speak into the microphone.")).toBe(false);
  sets.level = 4;
  shown.rerender(app());
  expect(says("You speak into the microphone.")).toBe(true);
});

test("a finished practice gets feedback, and can be followed by another", async () => {
  startFakes();
  const media = fakeMedia();
  sets.has = true;
  sets.read = SET;
  go("/test/speaking");
  open();
  await press("Start");
  await say(media);
  await press("Finish part 1");
  fireEvent.error(screen.getByRole("img"));
  await press("Skip this picture");
  await press("Start answer");
  await wait(1);
  await press("Done");
  await press("Finish part 3");
  await press("Practise again");
  expect(says("You speak into the microphone.")).toBe(true);
  await goesBack();
});
