// One clip and its transcript: docs/listening.md §2, §3, §8.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import * as audio from "../../lib/audio";
import { button, fakeMedia, tap } from "../../lib/test-media";
import { clipById, recordingsOf } from "./clips";
import { completed, open } from "./testing";

const prefetched = vi.fn();
let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  media = fakeMedia();
  prefetched.mockReset();
  vi.spyOn(audio, "prefetchClips").mockImplementation((paths) => {
    prefetched(paths);
    return Promise.resolve();
  });
});

const lines = () => screen.queryAllByRole("listitem");
const clip = async (id: string, level = 1) => {
  await open(level, `/listening/clip?clip=${id}`);
  return screen.findByRole("heading", { level: 1 });
};
const rest = clipById("hsk1-rest");
const first = () => {
  const line = rest?.lines[0];
  if (!line) throw new Error("no clip");
  return line;
};

test("opens with the text hidden and the clip fetched", async () => {
  expect(await clip("hsk1-rest")).toHaveTextContent("At the restaurant");
  expect(document.title).toBe("At the restaurant · Learn Chinese");
  expect(screen.getByText("LISTEN · HSK 1")).toBeInTheDocument();
  expect(screen.getByText("Transcript hidden")).toBeInTheDocument();
  expect(screen.queryByText(first().zh)).toBeNull();
  // An effect of the screen: it may run after the screen is there.
  await vi.waitFor(() => {
    expect(prefetched).toHaveBeenCalledWith(recordingsOf(rest ? [rest] : []));
  });
});

test("the text comes one layer at a time", async () => {
  await clip("hsk1-rest");
  const { zh, pinyin, english } = first();
  const shown = () =>
    [zh, pinyin, english].map((text) => screen.queryByText(text) !== null);
  await tap("Show Hanzi");
  expect(lines()).toHaveLength(4);
  expect(shown()).toEqual([true, false, false]);
  await tap("Add Pinyin");
  expect(shown()).toEqual([true, true, false]);
  await tap("Add English");
  expect(shown()).toEqual([true, true, true]);
  expect(button("Hide transcript")).toHaveAttribute("aria-expanded", "true");
  await tap("Hide transcript");
  expect(shown()).toEqual([false, false, false]);
});

test("Hide closes it early, and a double tap reveals one layer", async () => {
  await clip("hsk1-rest");
  fireEvent.click(button("Show Hanzi"), { detail: 1 });
  fireEvent.click(button("Add Pinyin"), { detail: 2 });
  expect(screen.queryByText(first().pinyin)).toBeNull();
  await tap("Hide transcript");
  expect(lines()).toHaveLength(0);
});

test("the Dock is told when the lines are open and long", async () => {
  await clip("hsk1-rest");
  const long = () => button(/^Answer questions/).closest("[data-long]");
  expect(long()).toBeNull();
  await tap("Show Hanzi");
  expect(long()).not.toBeNull();
});

test("the line being heard is marked in the transcript", async () => {
  await clip("hsk1-rest");
  await tap("Show Hanzi");
  await tap("Play clip");
  media.reach(rest?.lines[2]?.startSec ?? 0);
  expect(lines().map((line) => line.getAttribute("aria-current"))).toEqual([
    "false",
    "false",
    "true",
    "false",
  ]);
  const [, , third] = lines();
  if (!third) throw new Error("no third line");
  expect(within(third).getByText("Speaker A:")).toBeInTheDocument();
});

// WebKit: the time of a playing clip moves at every read.
test.each([
  ["practice", false, "Play clip", "Pause clip"],
  ["exam", true, "Start exam playback", "Playing in exam conditions, no pause"],
])(
  "a clip plays while its time moves at every read: %s",
  async (_, strict, play, playing) => {
    media.moving = true;
    await clip("hsk1-rest");
    if (strict)
      fireEvent.click(screen.getByRole("switch", { name: "Exam conditions" }));
    await tap(play);
    media.reach(rest?.lines[2]?.startSec ?? 0);
    button(playing);
  },
);

test("Exam conditions hide the text until the plays finish", async () => {
  await clip("hsk1-rest");
  await tap("Show Hanzi");
  const exam = screen.getByRole("switch", { name: "Exam conditions" });
  expect(exam).toHaveAccessibleDescription("Plays twice · no pause or text");
  fireEvent.click(exam);
  expect(exam).toBeChecked();
  expect(screen.getByText("Transcript locked")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Show Hanzi" })).toBeNull();
  fireEvent.click(exam);
  // Back in practice, hidden again.
  expect(button("Show Hanzi")).toBeInTheDocument();
});

test("the tip is said only until a first clip is completed", async () => {
  await clip("hsk1-rest");
  await screen.findByText("When you are ready, try Exam conditions above.");
});

test("a learner who has completed a clip is not told again", async () => {
  completed("hsk1-weather");
  await clip("hsk1-rest");
  await vi.waitFor(() => {
    expect(
      screen.queryByText("When you are ready, try Exam conditions above."),
    ).toBeNull();
  });
});

test.each(["hsk9-none", ""])(
  "an unknown clip (%s) leads to the hub",
  async (id) => {
    await open(1, `/listening/clip?clip=${id}`);
    await screen.findByRole("heading", { name: "Listening" });
    expect(location.pathname).toBe("/listening");
  },
);

test("a clip of a locked level leads to the hub", async () => {
  await open(1, "/listening/clip?clip=hsk2-subway", 1);
  await screen.findByRole("heading", { name: "Listening" });
});

test("Back leads to the hub when the app opened on the clip", async () => {
  await clip("hsk1-rest");
  await tap("Back to Listening");
  await screen.findByRole("heading", { name: "Listening" });
});

const exam = () => screen.getByRole("switch", { name: "Exam conditions" });

test("the second tap of a double tap does not switch it back", async () => {
  await clip("hsk1-rest");
  fireEvent.click(exam(), { detail: 1 });
  fireEvent.click(exam(), { detail: 2 });
  expect(exam()).toBeChecked();
});

test("the tip is not said while the text is locked", async () => {
  await clip("hsk1-rest");
  await screen.findByText("When you are ready, try Exam conditions above.");
  fireEvent.click(exam());
  expect(
    screen.queryByText("When you are ready, try Exam conditions above."),
  ).toBeNull();
});

test("another clip starts afresh", async () => {
  await clip("hsk1-rest");
  await tap("Show Hanzi");
  fireEvent.click(exam());
  fireEvent.click(exam());
  await tap("Show Hanzi");
  act(() => {
    history.pushState(null, "", "/listening/clip?clip=hsk1-weather");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await screen.findByRole("heading", { name: "Weather today" });
  expect(screen.getByText("Transcript hidden")).toBeInTheDocument();
});

test("the focus stays with the transcript's button", async () => {
  await clip("hsk1-rest");
  const stays = button("Show Hanzi");
  stays.focus();
  for (const name of ["Show Hanzi", "Add Pinyin", "Add English"])
    await tap(name);
  await tap("Hide transcript");
  expect(document.activeElement).toBe(stays);
  await tap("Show Hanzi");
  button("Hide transcript").focus();
  await tap("Hide transcript");
  expect(document.activeElement).toBe(stays);
});
