// The Listening hub, its topics and Hear again: docs/listening.md §3 and §8.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import * as data from "../../data/functions";
import * as audio from "../../lib/audio";
import * as media from "../../lib/media";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { duration } from "../../lib/format";
import { clipsOfLevel, recordingsOf, seconds } from "./clips";
import { completed, open, shell } from "./testing";
import { TOPICS, topicOf } from "./topics";

const DAY = 86_400_000;
function the<T>(found: T | undefined): T {
  if (found === undefined) throw new Error("nothing there");
  return found;
}
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString();
const reviewed = (days: number, more = {}) => ({
  lastRating: "good" as const,
  lastReviewedAt: daysFromNow(-days),
  dueAt: daysFromNow(5),
  ...more,
});

// A hundred clips a level, as there will be: each a released clip of its level
// under another name, length and topic. None is of Home & errands.
vi.mock("../../../../data/content/listening/clips.json", async (original) => {
  const { default: released } = await original<{
    default: {
      level: number;
      lines: object[];
    }[];
  }>();
  const topics = [
    "Daily Life: Dining",
    "Daily Life: Transport and travel",
    "Daily Life: Shopping",
    "Daily Life: Health",
    "Basic Info: Personal info",
    "Daily Life: Leisure",
    "Education: Learning",
    "Basic Info: Environment",
  ];
  return {
    default: [1, 2, 3].flatMap((level) => {
      const base = released.find((clip) => clip.level === level);
      return Array.from({ length: 100 }, (_, i) => {
        const id = `hsk${String(level)}-c${String(i).padStart(3, "0")}`;
        return {
          ...base,
          id,
          topics: [topics[i % topics.length]],
          titleEn: `Clip ${String(level)}.${String(i)}`,
          audio: { full: `${id}.mp4`, lines: { 1: `${id}-1.mp4` } },
          lines: [{ ...base?.lines[0], startSec: 0, endSec: 10 + (i % 31) }],
          questions: [],
        };
      });
    }),
  };
});

const prefetched = vi.fn();
beforeEach(() => {
  prefetched.mockReset();
  vi.spyOn(audio, "prefetchClips").mockImplementation((paths) => {
    prefetched(paths);
    return Promise.resolve();
  });
});

const card = async (label = "Next clip") =>
  within(await screen.findByRole("region", { name: label }));
const clipTitle = async (label?: string) =>
  (await card(label)).getByRole("heading").textContent;
const listen = async (label?: string) =>
  (await card(label)).getByRole("link", { name: "Listen" });
const tiles = () =>
  within(
    screen.getByRole("heading", { name: "Topics" })
      .parentElement as HTMLElement,
  ).getAllByRole("link");
const rows = () =>
  within(screen.getByRole("list", { name: / clips$|^Heard/ })).getAllByRole(
    "listitem",
  );
const review = () => screen.queryByRole("link", { name: /^To review/ });
const shortest = (level: number) =>
  clipsOfLevel(level).toSorted(
    (a, b) => seconds(a) - seconds(b) || a.id.localeCompare(b.id),
  );
const offline = (kept: readonly ReturnType<typeof clipsOfLevel>[number][]) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  vi.spyOn(media, "clipsKept").mockResolvedValue(new Set(recordingsOf(kept)));
};

test("the first day: the shortest clip, the topics and the note", async () => {
  await open(1);
  const [first] = shortest(1);
  if (!first) throw new Error("no clips");
  expect(await clipTitle()).toBe(first.titleEn);
  const next = await card();
  expect(next.getByText("First clip")).toBeInTheDocument();
  expect(
    next.getByText(`${topicOf(first).name} · ${duration(seconds(first))}`),
  ).toBeInTheDocument();
  expect(await listen()).toHaveAttribute(
    "href",
    `/listening/clip?clip=${first.id}`,
  );
  expect(await listen()).toHaveAccessibleDescription(first.titleEn);
  expect(
    screen.getByText("Listen first. The text stays hidden."),
  ).toBeInTheDocument();
  expect(review()).toBeNull();
  expect(screen.queryByRole("link", { name: "Hear again" })).toBeNull();
  expect(screen.queryByText(/All caught up/)).toBeNull();
  expect(document.title).toBe("Listening · Learn Chinese");
  expect(screen.getByText("听")).toBeInTheDocument();
});

// Every level's file.
test.each([1, 2, 3])(
  "HSK %i has a tile for each of its topics, counted",
  async (level) => {
    await open(level);
    await card();
    const clips = clipsOfLevel(level);
    const expected = TOPICS.flatMap((topic) => {
      const count = clips.filter((clip) => topicOf(clip) === topic).length;
      return count ? [`${topic.name} 0/${String(count)} heard`] : [];
    });
    expect(tiles().map((tile) => tile.textContent)).toEqual(expected);
    expect(level).toBeLessThanOrEqual(CONTENT_MAX_LEVEL);
  },
);

test("a tile is complete when all are heard and none is missed", async () => {
  const health = clipsOfLevel(1).filter(
    (clip) => topicOf(clip).slug === "health",
  );
  for (const clip of health) completed(clip.id, reviewed(3));
  await open(1);
  await card();
  const tile = () => screen.getByRole("link", { name: /^Health/ });
  expect(tile()).toHaveAttribute("data-done");
  expect(tile()).toHaveTextContent("complete");
  expect(screen.queryByText(/^Listen first/)).toBeNull();
  expect(tile()).toHaveAttribute("href", "/listening/topic?t=health");
});

test("a missed clip keeps its tile from being complete", async () => {
  const health = clipsOfLevel(1).filter(
    (clip) => topicOf(clip).slug === "health",
  );
  health.forEach((clip, i) => {
    completed(clip.id, reviewed(3, i ? {} : { lastRating: "again" }));
  });
  await open(1);
  await card();
  const tile = screen.getByRole("link", { name: /^Health/ });
  expect(tile).not.toHaveAttribute("data-done");
  expect(tile).toHaveTextContent(
    `${String(health.length)}/${String(health.length)} heard`,
  );
});

test("to review counts the due clips but the card's", async () => {
  const [a, b, c] = shortest(1).slice(-3);
  if (!a || !b || !c) throw new Error("no clips");
  completed(a.id, reviewed(3, { dueAt: daysFromNow(-1) }));
  completed(b.id, reviewed(9, { dueAt: daysFromNow(-4) }));
  completed(c.id, reviewed(2, { dueAt: daysFromNow(2) }));
  await open(1);
  await card();
  expect(review()).toHaveTextContent(
    `To review 2 clips to review Next: ${b.titleEn}`,
  );
  expect(review()).toHaveAttribute("href", `/listening/clip?clip=${b.id}`);
});

test("with every clip heard, the card still has one", async () => {
  clipsOfLevel(1).forEach((clip, i) => {
    completed(clip.id, reviewed(i ? 3 : 36, { dueAt: daysFromNow(-1) }));
  });
  await open(1);
  const [first] = clipsOfLevel(1);
  expect(await clipTitle()).toBe(first?.titleEn);
  expect((await card()).getByText("Heard 5 weeks ago")).toBeInTheDocument();
  // The card's clip is not counted among those to review.
  expect(review()).toHaveTextContent(
    `${String(clipsOfLevel(1).length - 1)} clips to review`,
  );
});

test("nothing is offered before the learner's rows are read", async () => {
  vi.spyOn(data, "useReviewItems").mockReturnValue(undefined);
  await open(1);
  await screen.findByRole("heading", { level: 1 });
  expect(screen.queryByRole("region", { name: "Next clip" })).toBeNull();
});

test("only a short list is fetched ahead, not the level", async () => {
  await open(1);
  await card();
  await vi.waitFor(() => {
    expect(prefetched).toHaveBeenCalledWith(recordingsOf(shortestOffered(1)));
  });
  expect(prefetched).toHaveBeenCalledOnce();
});

// The five the rule gives a first day: the shortest, in any topic.
function shortestOffered(level: number) {
  const left = shortest(level);
  const taken: typeof left = [];
  let last: (typeof left)[number] | undefined;
  while (taken.length < 5) {
    const pick: (typeof left)[number] | undefined =
      (last &&
        left
          .slice(0, 3)
          .find((clip) => topicOf(clip) !== topicOf(the(last)))) ??
      left[0];
    if (!pick) break;
    left.splice(left.indexOf(pick), 1);
    taken.push((last = pick));
  }
  return taken;
}

test("a level picked changes the whole screen and fetches its list", async () => {
  await open(1);
  await card();
  fireEvent.click(screen.getByRole("button", { name: "HSK level: HSK 1" }));
  fireEvent.click(screen.getByRole("button", { name: "HSK 2" }));
  await vi.waitFor(() => {
    expect(prefetched).toHaveBeenLastCalledWith(
      recordingsOf(shortestOffered(2)),
    );
  });
  expect(await clipTitle()).toBe(shortest(2)[0]?.titleEn);
  await vi.waitFor(() => {
    expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(2);
  });
});

test("with no connection only stored clips are offered", async () => {
  const [, second, third] = shortest(1);
  if (!second || !third) throw new Error("no clips");
  completed(third.id, reviewed(9, { dueAt: daysFromNow(-4) }));
  offline([second]);
  await open(1);
  expect(await clipTitle()).toBe(second.titleEn);
  // Due, but not on the device.
  expect(review()).toBeNull();
});

test("a clip missing one recording is not stored", async () => {
  const [first, second] = shortest(1);
  if (!first || !second) throw new Error("no clips");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  vi.spyOn(media, "clipsKept").mockResolvedValue(
    new Set([...recordingsOf([first]).slice(1), ...recordingsOf([second])]),
  );
  await open(1);
  expect(await clipTitle()).toBe(second.titleEn);
});

test("with nothing stored the card says to connect, with no button", async () => {
  offline([]);
  await open(1);
  const next = await card();
  expect(next.getByText("Connect to get clips")).toBeInTheDocument();
  expect(next.queryByRole("link")).toBeNull();
});

test("going offline is seen", async () => {
  await open(1);
  await listen();
  offline([]);
  await act(async () => {
    dispatchEvent(new Event("offline"));
    await Promise.resolve();
  });
  expect((await card()).getByText("Connect to get clips")).toBeInTheDocument();
});

const food = () =>
  clipsOfLevel(1)
    .filter((clip) => topicOf(clip).slug === "food")
    .toSorted((a, b) => seconds(a) - seconds(b) || a.id.localeCompare(b.id));

test("a topic: its count, its next clip and the rest in order", async () => {
  const [a, b, c, d] = food().slice(-4);
  if (!a || !b || !c || !d) throw new Error("too few clips");
  completed(a.id, reviewed(3));
  completed(b.id, reviewed(9));
  completed(c.id, reviewed(2, { lastRating: "again" }));
  completed(d.id, reviewed(4, { lastRating: "again" }));
  await open(1, "/listening/topic?t=food");
  const total = food().length;
  expect(await screen.findByText(`4 of ${String(total)} heard`)).toBeTruthy();
  expect(document.title).toBe("Food · Listening · Learn Chinese");
  const [first, ...fresh] = food().slice(0, -4);
  expect(await clipTitle("Next clip in Food")).toBe(first?.titleEn);
  // Nine or more: six, then ten at a time.
  expect(total - 1).toBeGreaterThan(8);
  expect(rows()).toHaveLength(6);
  while (screen.queryByRole("button", { name: "Show more" }))
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
  expect(rows().map((row) => row.querySelector("a span")?.textContent)).toEqual(
    [...fresh, d, c, b, a].map((clip) => clip.titleEn),
  );
  const [missed, , heard] = rows().slice(-4);
  expect(missed).toHaveTextContent(
    `${d.titleEn} Missed ${duration(seconds(d))}`,
  );
  expect(heard).toHaveTextContent(`${b.titleEn} Heard ${duration(seconds(b))}`);
  expect(rows()[0]?.textContent).toBe(
    `${fresh[0]?.titleEn ?? ""}  ${duration(seconds(the(fresh[0])))}`,
  );
});

test("Show more gives the focus to the first row it brought", async () => {
  await open(1, "/listening/topic?t=food");
  await card("Next clip in Food");
  fireEvent.click(screen.getByRole("button", { name: "Show more" }));
  expect(document.activeElement).toBe(rows()[6]?.firstElementChild);
});

test("an unknown topic leads to the hub", async () => {
  await open(1, "/listening/topic?t=cooking");
  expect(await clipTitle()).toBeTruthy();
  expect(location.pathname).toBe("/listening");
});

test("a topic the level has none of leads to the hub", async () => {
  const none = TOPICS.find(
    (topic) => !clipsOfLevel(1).some((clip) => topicOf(clip) === topic),
  );
  expect(none).toBeDefined();
  await open(1, `/listening/topic?t=${none?.slug ?? ""}`);
  await card();
  expect(location.pathname).toBe("/listening");
});

test("a row with no connection is dimmed and does not open", async () => {
  const [first, second, third] = food();
  if (!first || !second || !third) throw new Error("no clips");
  offline([first, third]);
  await open(1, "/listening/topic?t=food");
  expect(await clipTitle("Next clip in Food")).toBe(first.titleEn);
  const [away, kept] = rows();
  expect(away).toHaveTextContent(`${second.titleEn} Needs connection`);
  expect(within(away as HTMLElement).queryByRole("link")).toBeNull();
  expect(away?.firstElementChild).toHaveAttribute("data-away");
  expect(within(kept as HTMLElement).getByRole("link")).toHaveTextContent(
    third.titleEn,
  );
});

test("Hear again: the heard clips, finished last first, ten at a time", async () => {
  const heard = shortest(1).slice(0, 12);
  heard.forEach((clip, i) => {
    completed(clip.id, reviewed(i + 1));
  });
  await open(1, "/listening/heard");
  await screen.findByRole("list", { name: "Heard clips" });
  expect(document.title).toBe("Hear again · Learn Chinese");
  expect(rows()).toHaveLength(10);
  const [first, second] = heard;
  expect(rows()[0]).toHaveTextContent(
    `${first?.titleEn ?? ""} Heard Yesterday · ${duration(seconds(the(first)))}`,
  );
  expect(rows()[1]).toHaveTextContent(
    `${second?.titleEn ?? ""} Heard 2 days ago · ${duration(seconds(the(second)))}`,
  );
  fireEvent.click(screen.getByRole("button", { name: "Show more" }));
  expect(rows()).toHaveLength(12);
  expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
});

test("Hear again with nothing heard leads to the hub", async () => {
  await open(1, "/listening/heard");
  await card();
  expect(location.pathname).toBe("/listening");
});

test("another level's clips are that level's", async () => {
  completed(the(shortest(2)[0]).id, reviewed(3, { dueAt: daysFromNow(-1) }));
  await open(1);
  await card();
  expect(review()).toBeNull();
  expect(screen.queryByRole("link", { name: "Hear again" })).toBeNull();
});

test("a locked level says how to open it", async () => {
  await open(1, "/listening", 1);
  await card();
  fireEvent.click(screen.getByRole("button", { name: /^HSK level/ }));
  fireEvent.click(screen.getByRole("button", { name: "HSK 2 · Locked" }));
  expect(screen.getByRole("alert")).toHaveTextContent(/mock/);
});

test("Back leads Home", async () => {
  await open(1);
  fireEvent.click(screen.getByRole("button", { name: "Back to Home" }));
  expect(
    await screen.findByRole("heading", { name: "Elsewhere" }),
  ).toBeInTheDocument();
});

test("a clip comes due while the app is away", async () => {
  const [first] = clipsOfLevel(1);
  completed(the(first).id, { ...reviewed(3), dueAt: daysFromNow(1) });
  await open(1);
  await card();
  expect(review()).toBeNull();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.now() + 2 * DAY);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(review()).toHaveTextContent(the(first).titleEn);
  vi.useRealTimers();
});

test("the list stays while the device is looked at", async () => {
  await open(1, "/listening/topic?t=food");
  await card("Next clip in Food");
  fireEvent.click(screen.getByRole("button", { name: "Show more" }));
  const before = rows().length;
  const focused = document.activeElement;
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  vi.spyOn(media, "clipsKept").mockReturnValue(new Promise(() => undefined));
  act(() => {
    dispatchEvent(new Event("offline"));
  });
  expect(rows()).toHaveLength(before);
  expect(document.activeElement).toBe(focused);
});
