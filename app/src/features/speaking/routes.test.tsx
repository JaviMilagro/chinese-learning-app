// The way into HSK Speaking: its tab and its screen, with and without a set.

import { act, render, screen } from "@testing-library/react";
import { BrowserRouter, Route, Routes } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { SpeakingSet } from "../../lib/content-types";
import { tap } from "../../lib/test-media";
import { SpeakingScreen, SpeakingTab } from "./routes";

const sets = vi.hoisted(() => ({
  read: undefined as SpeakingSet | null | undefined,
  has: false,
  level: 3,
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
  window.history.replaceState({ idx: 0 }, "", "/test");
});

const open = () =>
  render(
    <BrowserRouter>
      <Routes>
        <Route
          path="/test"
          element={<SpeakingTab level={3} later={<p>Later</p>} />}
        />
        <Route path="/test/speaking" element={<SpeakingScreen />} />
      </Routes>
    </BrowserRouter>,
  );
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
  sets.has = true;
  sets.read = {
    setId: "hsk3-1",
    level: 3,
    repeat: [],
    pictures: [],
    questions: [],
  };
  open();
  await tap("Practise speaking");
  await act(() => Promise.resolve());
  expect(location.pathname).toBe("/test/speaking");
  expect(says("Reloading the page loses this practice.")).toBe(true);
});

test.each([
  [undefined, "Loading…"],
  [null, "The practice could not be loaded."],
])("a set read as %s is said so", (read, text) => {
  sets.has = true;
  sets.read = read;
  go("/test/speaking");
  open();
  expect(says(new RegExp(text))).toBe(true);
});
