// The Listening hub: docs/listening.md §3, §4 and §8.

import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import * as audio from "../../lib/audio";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { duration } from "../../lib/format";
import {
  clipsOfLevel,
  recordingsOf,
  seconds,
  typesOf,
  type Clip,
} from "./clips";
import { completed, open, shell } from "./testing";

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
  const [rest] = clipsOfLevel(1) as [Clip];
  expect(card("At the restaurant")).toHaveTextContent(
    `Dialogue · ${duration(seconds(rest))} · 3 questions Recommended At the restaurant 在饭店 · zài fàndiàn`,
  );
  expect(card("Weather today")).toHaveTextContent("Unplayed");
  expect(card("At the restaurant")).toHaveAttribute(
    "href",
    "/listening/clip?clip=hsk1-rest",
  );
  expect(document.title).toBe("Listening · Learn Chinese");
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

test("every level with content has clips, all of them recorded", () => {
  for (let level = 1; level <= CONTENT_MAX_LEVEL; level++) {
    const clips = clipsOfLevel(level);
    expect(clips).toHaveLength(3);
    expect(typesOf(clips).length).toBeGreaterThan(1);
    for (const clip of clips) expect(clip.audio.full).toMatch(/\.mp4$/);
  }
});

test("a filter is kept in the address, and an unknown one shows all", async () => {
  await open(1, "/listening?type=dialogue");
  expect(await titles()).toEqual(["At the restaurant"]);
  expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
    "HSK 1 · Dialogues",
  );
  expect(screen.getByText("1 clip")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Phrases & Qs" }));
  expect(location.search).toBe("?type=phrases");
  fireEvent.click(screen.getByRole("tab", { name: "All" }));
  expect(location.search).toBe("");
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
  expect(prefetched).toHaveBeenCalledWith(recordingsOf(clipsOfLevel(1)));
  // The full clip, each line and each spoken question.
  expect(recordingsOf(clipsOfLevel(1))).toHaveLength(3 + 11 + 9);
});

test("a level picked changes the app's level and drops the filter", async () => {
  await open(1, "/listening?type=phrases");
  await cards();
  fireEvent.click(screen.getByRole("button", { name: "HSK level: HSK 1" }));
  fireEvent.click(screen.getByRole("button", { name: "HSK 2" }));
  await vi.waitFor(() => {
    expect(screen.getByText("Taking the subway")).toBeInTheDocument();
  });
  expect(location.search).toBe("");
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
  await vi.waitFor(async () => {
    fireEvent.click(await screen.findByRole("button", { name: /^HSK level/ }));
    fireEvent.click(screen.getByRole("button", { name: "HSK 2 · Locked" }));
  });
  expect(screen.getByRole("alert")).toHaveTextContent(/mock/);
});

test("Back leads Home", async () => {
  await open(1);
  fireEvent.click(screen.getByRole("button", { name: "Back to Home" }));
  expect(
    await screen.findByRole("heading", { name: "Elsewhere" }),
  ).toBeInTheDocument();
});
