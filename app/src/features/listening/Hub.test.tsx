// The Listening hub: docs/listening.md §3, §4 and §8.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import content from "../../../../data/content/listening/clips.json";
import * as data from "../../data/functions";
import * as audio from "../../lib/audio";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { duration, rate } from "../../lib/format";
import { clipsOfLevel, recordingsOf, typesOf } from "./clips";
import { completed, open, shell } from "./testing";

// These tests are about the hub, over the nine clips whose titles they name:
// scripts/audio_clips.py releases more.
vi.mock("../../../../data/content/listening/clips.json", async (original) => {
  const file = await original<{ default: unknown[] }>();
  return { default: file.default.slice(0, 9) };
});

const DAY = 86_400_000;
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString();

const prefetched = vi.fn();
beforeEach(() => {
  prefetched.mockReset();
  vi.spyOn(audio, "prefetchClips").mockImplementation((paths) => {
    prefetched(paths);
    return Promise.resolve();
  });
});

const cards = async () =>
  within(await screen.findByRole("list")).getAllByRole("link");
const titles = async () =>
  (await cards()).map((card) => card.querySelector("strong")?.textContent);
const tabs = () => screen.getAllByRole("tab").map((tab) => tab.textContent);
// The element of this kind around the bold words.
const around = (text: string | RegExp, selector: string) => {
  const found = screen
    .getByText(text, { selector: "strong" })
    .closest<HTMLElement>(selector);
  if (!found) throw new Error(`no ${selector} around ${String(text)}`);
  return found;
};
const card = (title: string) => around(title, "a");
// The review card, under the list.
const review = () =>
  around(/^(Clips to review|All caught up)$/, "[data-review]");

test("shows the clips of the learner's level, none played", async () => {
  await open(1);
  expect(await titles()).toEqual([
    "At the restaurant",
    "Weather today",
    "Buying fruit",
  ]);
  // The length is the file's: recordings are measured again when they change.
  const rest = content.find((clip) => clip.id === "hsk1-rest");
  const length = Math.max(...(rest?.lines ?? []).map((line) => line.endSec));
  expect(card("At the restaurant")).toHaveTextContent(
    `Dialogue · ${duration(length)} · 3 questions Recommended At the restaurant 在饭店 · zài fàndiàn`,
  );
  expect(card("Weather today")).toHaveTextContent("Unplayed");
  expect(card("At the restaurant")).toHaveAttribute(
    "href",
    "/listening/clip?clip=hsk1-rest",
  );
  expect(document.title).toBe("Listening · Learn Chinese");
  // The large character behind the hub.
  expect(screen.getByText("听")).toBeInTheDocument();
});

// Every level's file, not only the first.
test.each([
  [1, ["All ", "Phrases & Qs ", "Dialogues "]],
  [2, ["All ", "Dialogues ", "Monologues "]],
  [3, ["All ", "Dialogues ", "Monologues "]],
])("HSK %i has a filter only for the types it has", async (level, names) => {
  await open(level);
  expect(await titles()).toEqual(
    clipsOfLevel(level).map((clip) => clip.titleEn),
  );
  expect(tabs()).toEqual(names);
  for (const tab of screen.getAllByRole("tab")) {
    fireEvent.click(tab);
    expect((await cards()).length).toBeGreaterThan(0);
  }
});

test("every level with content has clips, all of them recorded", async () => {
  const { default: released } = await vi.importActual<{
    default: typeof content;
  }>("../../../../data/content/listening/clips.json");
  for (const clip of released) expect(clip.audio.full).toMatch(/\.mp4$/);
  for (let level = 1; level <= CONTENT_MAX_LEVEL; level++) {
    const clips = clipsOfLevel(level);
    expect(clips).toHaveLength(3);
    expect(typesOf(clips).length).toBeGreaterThan(1);
  }
});

test("a filter is kept in the address, in place of the entry before", async () => {
  await open(1, "/listening?type=dialogue");
  expect(await titles()).toEqual(["At the restaurant"]);
  expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
    "HSK 1 · Dialogues",
  );
  expect(screen.getByText("1 clip")).toBeInTheDocument();
  const entries = history.length;
  fireEvent.click(screen.getByRole("tab", { name: "Phrases & Qs" }));
  expect(location.search).toBe("?type=phrases");
  fireEvent.click(screen.getByRole("tab", { name: "All" }));
  expect(location.search).toBe("");
  // Back leaves the hub, not one filter after another.
  expect(history.length).toBe(entries);
});

test("Recommended is the level's first unplayed clip, not the filter's", async () => {
  await open(1, "/listening?type=phrases");
  expect(await titles()).toEqual(["Weather today", "Buying fruit"]);
  expect(screen.queryByText("Recommended")).toBeNull();
});

test("a tip stands under a list of fewer than three cards", async () => {
  await open(1);
  await cards();
  const tip = () => screen.queryByText(/^Practice with replay/);
  expect(tip()).toBeNull();
  fireEvent.click(screen.getByRole("tab", { name: "Dialogues" }));
  expect(tip()?.closest("p")).toHaveTextContent(rate(audio.SLOW_RATE));
});

test("no clip is listed before the learner's rows are read", async () => {
  vi.spyOn(data, "useReviewItems").mockReturnValue(undefined);
  await open(1);
  await screen.findByRole("tablist");
  expect(screen.queryByRole("list")).toBeNull();
});

test("a clip comes due while the app is away", async () => {
  completed("hsk1-rest", { lastRating: "good", dueAt: daysFromNow(1) });
  await open(1);
  await cards();
  expect(card("At the restaurant")).toHaveTextContent("Learning");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(daysFromNow(2));
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(card("At the restaurant")).toHaveTextContent("Due");
  expect(review()).toHaveTextContent("Clips to review At the restaurant");
});

test("an unknown filter shows every clip", async () => {
  await open(1, "/listening?type=monologue");
  expect(await titles()).toHaveLength(3);
});

test("a completed clip shows its status, and the next one is recommended", async () => {
  completed("hsk1-rest", { lastRating: "again", dueAt: daysFromNow(1) });
  completed("hsk1-weather", { lastRating: "good", dueAt: daysFromNow(-1) });
  await open(1);
  await cards();
  expect(card("At the restaurant")).toHaveTextContent("Mistake");
  expect(card("Weather today")).toHaveTextContent("Due");
  expect(card("Buying fruit")).toHaveTextContent("Recommended");
  expect(card("Buying fruit")).toHaveAttribute("data-recommended");
});

test("the clips to review are the due ones, the longest waiting first", async () => {
  completed("hsk1-rest", { lastRating: "good", dueAt: daysFromNow(-1) });
  completed("hsk1-weather", { lastRating: "again", dueAt: daysFromNow(-3) });
  // Missed today: due tomorrow.
  completed("hsk1-fruit", { lastRating: "again", dueAt: daysFromNow(1) });
  await open(1);
  await cards();
  expect(review()).toHaveTextContent(
    "Clips to review 2 clips · next: Weather today",
  );
  expect(review()).toHaveAttribute("href", "/listening/clip?clip=hsk1-weather");
  // Whatever the filter shows.
  fireEvent.click(screen.getByRole("tab", { name: "Dialogues" }));
  expect(review()).toHaveTextContent("2 clips");
});

test("one clip to review is named; none reads calmly", async () => {
  completed("hsk2-subway", { lastRating: "good", dueAt: daysFromNow(-1) });
  completed("hsk1-rest", { lastRating: "good", dueAt: daysFromNow(1) });
  await open(1);
  await cards();
  expect(review()).toHaveTextContent("All caught up No HSK 1 clips are due");
  expect(review()).not.toHaveAttribute("href");
});

test("another level's due clip is that level's", async () => {
  completed("hsk2-subway", { lastRating: "good", dueAt: daysFromNow(-1) });
  await open(2);
  await cards();
  expect(review()).toHaveTextContent("Clips to review Taking the subway");
});

test("the recordings of the level are fetched ahead", async () => {
  await open(1);
  await cards();
  // An effect of the screen: it may run after the screen is there.
  await vi.waitFor(() => {
    expect(prefetched).toHaveBeenCalledWith(recordingsOf(clipsOfLevel(1)));
  });
  // The full clip, each line and each spoken question.
  expect(recordingsOf(clipsOfLevel(1))).toHaveLength(3 + 11 + 9);
});

test("a level picked changes the app's level and drops the filter", async () => {
  await open(1, "/listening?type=phrases");
  await cards();
  const entries = history.length;
  fireEvent.click(screen.getByRole("button", { name: "HSK level: HSK 1" }));
  fireEvent.click(screen.getByRole("button", { name: "HSK 2" }));
  await vi.waitFor(() => {
    expect(screen.getByText("Taking the subway")).toBeInTheDocument();
  });
  expect(location.search).toBe("");
  expect(history.length).toBe(entries);
  // The new level's recordings are fetched ahead too.
  expect(prefetched).toHaveBeenLastCalledWith(recordingsOf(clipsOfLevel(2)));
  await vi.waitFor(() => {
    expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(2);
  });
});

test("a locked level says how to open it", async () => {
  await open(1);
  Object.assign(shell.server.profiles.get(shell.me) ?? {}, {
    highest_unlocked_level: 1,
  });
  shell.restart();
  // The list is opened once: the saved rows show until the new read is in, and
  // the list follows. Pressing again until it does would close it.
  fireEvent.click(await screen.findByRole("button", { name: /^HSK level/ }));
  fireEvent.click(
    await screen.findByRole("button", { name: "HSK 2 · Locked" }),
  );
  expect(screen.getByRole("alert")).toHaveTextContent(/mock/);
  // Said until the level changes.
  Object.assign(shell.server.profiles.get(shell.me) ?? {}, {
    highest_unlocked_level: 2,
  });
  shell.restart();
  fireEvent.click(await screen.findByRole("button", { name: /^HSK level/ }));
  fireEvent.click(await screen.findByRole("button", { name: "HSK 2" }));
  expect(screen.queryByRole("alert")).toBeNull();
});

test("Back leads Home", async () => {
  await open(1);
  fireEvent.click(screen.getByRole("button", { name: "Back to Home" }));
  expect(
    await screen.findByRole("heading", { name: "Elsewhere" }),
  ).toBeInTheDocument();
});
