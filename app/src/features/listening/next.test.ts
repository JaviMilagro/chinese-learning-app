// Which clip comes next: docs/listening.md §3.

import { describe, expect, test } from "vitest";
import type { FinishedClips } from "../../data/functions";
import { clipById, clipsOfLevel, recordingsOf, type Clip } from "./clips";
import {
  ago,
  aheadOf,
  isMissed,
  nextAfter,
  nextClip,
  reasonOf,
  type Row,
} from "./next";
import { TOPICS, topicOf } from "./topics";

const NOW = new Date(2026, 5, 15, 12);
// Days before now, at this time of day.
const daysAgo = (days: number, hour = 12) =>
  new Date(2026, 5, 15 - days, hour).toISOString();

const MACRO = {
  food: "Daily Life: Dining",
  travel: "Daily Life: Transport and travel",
  health: "Daily Life: Health",
};
const clip = (id: string, sec: number, topic: keyof typeof MACRO = "food") =>
  ({
    id,
    level: 1,
    topics: [MACRO[topic]],
    lines: [{ id: 1, endSec: sec }],
    audio: { full: `${id}.mp4`, lines: { 1: `${id}-1.mp4` } },
    questions: [{ spoken: { src: `${id}-q.mp4` } }, {}],
  }) as unknown as Clip;

const row = (id: string, days: number, more: Partial<Row> = {}): Row => ({
  itemKey: id,
  lastReviewedAt: daysAgo(days),
  lastRating: "good",
  dueAt: null,
  ...more,
});

const next = (
  clips: readonly Clip[],
  rows: readonly Row[] = [],
  {
    finished = {},
    ...options
  }: {
    finished?: FinishedClips;
    topic?: string;
    stored?: ReadonlySet<string>;
    justDone?: string;
  } = {},
) => nextClip(clips, rows, finished, { stored: null, ...options }, NOW)?.id;

describe("not heard", () => {
  test("the shortest comes first, and ties go by id", () => {
    expect(next([clip("c", 9), clip("b", 7), clip("a", 7)])).toBe("a");
  });

  test("of the three shortest, one of another topic than the last", () => {
    const clips = [
      clip("done", 5, "food"),
      clip("a", 10, "food"),
      clip("b", 11, "travel"),
      clip("c", 12, "health"),
    ];
    expect(next(clips, [row("done", 1)])).toBe("b");
    // The one finished last decides, not another.
    const two = [...clips, clip("older", 4, "travel")];
    expect(next(two, [row("done", 1), row("older", 3)])).toBe("b");
  });

  test("the third shortest is looked at", () => {
    const clips = [
      clip("done", 5),
      clip("a", 10),
      clip("b", 11),
      clip("c", 12, "travel"),
    ];
    expect(next(clips, [row("done", 1)])).toBe("c");
  });

  test("the fourth shortest is not looked at", () => {
    const clips = [
      clip("done", 5),
      clip("a", 10),
      clip("b", 11),
      clip("c", 12),
      clip("d", 13, "travel"),
    ];
    // All three share the last topic: the shortest wins.
    expect(next(clips, [row("done", 1)])).toBe("a");
  });

  test("in a topic, simply the shortest of the topic", () => {
    const clips = [clip("done", 5), clip("a", 10), clip("b", 11, "travel")];
    expect(next(clips, [row("done", 1)], { topic: "food" })).toBe("a");
    expect(next(clips, [row("done", 1)], { topic: "travel" })).toBe("b");
    expect(next(clips, [], { topic: "health" })).toBeUndefined();
  });

  test("comes before a missed one", () => {
    const clips = [clip("a", 5), clip("b", 50)];
    expect(next(clips, [row("a", 9, { lastRating: "again" })])).toBe("b");
  });
});

describe("all heard", () => {
  const clips = [clip("a", 5), clip("b", 6), clip("c", 7)];

  test("missed first, the longest since finished first", () => {
    expect(
      next(clips, [
        row("a", 30),
        row("b", 2, { lastRating: "again" }),
        row("c", 8, { lastRating: "again" }),
      ]),
    ).toBe("c");
  });

  test("then any other, the longest since finished first", () => {
    expect(next(clips, [row("a", 3), row("b", 9), row("c", 5)])).toBe("b");
    const ties = [row("c", 3), row("b", 3), row("a", 3)];
    expect(next(clips.toReversed(), ties)).toBe("a");
  });

  test("this device's finish counts where it is later than the row's", () => {
    const rows = [row("a", 30), row("b", 20), row("c", 10)];
    const finished = { a: { at: daysAgo(1), missed: false } };
    expect(next(clips, rows, { finished })).toBe("b");
  });
});

describe("finished today", () => {
  const clips = [clip("a", 5), clip("b", 6), clip("c", 7)];

  test("is set aside, by the learner's day", () => {
    expect(next(clips, [row("a", 0)])).toBe("b");
    // Late last night is yesterday.
    expect(
      next([clip("a", 5)], [row("a", 1, { lastReviewedAt: daysAgo(1, 23) })]),
    ).toBe("a");
    const rows = [row("a", 40), row("b", 20), row("c", 10)];
    const finished = { a: { at: daysAgo(0, 1), missed: true } };
    expect(next(clips, rows, { finished })).toBe("b");
  });

  test("all come back but the one just finished, once that is all", () => {
    const rows = [
      row("a", 0, { lastReviewedAt: daysAgo(0, 9) }),
      row("b", 0, { lastReviewedAt: daysAgo(0, 10) }),
      row("c", 0, { lastReviewedAt: daysAgo(0, 8) }),
    ];
    expect(next(clips, rows)).toBe("c");
    expect(next(clips, rows, { justDone: "c" })).toBe("a");
  });

  test("the only one comes back", () => {
    expect(next([clip("a", 5)], [row("a", 0)])).toBe("a");
    expect(next([clip("a", 5)], [], { justDone: "a" })).toBe("a");
  });

  test("a clip just finished waits before its row shows", () => {
    expect(next(clips, [], { justDone: "a" })).toBe("b");
    // And it is the last one, so its topic is passed over.
    const mixed = [clip("done", 5), clip("a", 6), clip("b", 7, "travel")];
    expect(next(mixed, [], { justDone: "done" })).toBe("b");
  });
});

test("with no connection only the clips on the device are picked", () => {
  const clips = [clip("a", 5), clip("b", 6)];
  expect(next(clips, [], { stored: new Set(["b"]) })).toBe("b");
  expect(next(clips, [], { stored: new Set() })).toBeUndefined();
});

describe("after a clip", () => {
  const clips = [
    clip("a", 5),
    clip("b", 6),
    clip("c", 7, "travel"),
    clip("d", 8, "travel"),
  ];
  const due = (id: string, days: number) =>
    row(id, 30, { dueAt: daysAgo(days) });
  const rows = [due("a", 9), due("c", 5), due("d", 2)];
  const after = (
    from: { review?: boolean; topic?: string },
    {
      finished = {},
      stored = null,
    }: { finished?: FinishedClips; stored?: ReadonlySet<string> | null } = {},
  ) => nextAfter(clips, rows, finished, "a", from, stored, NOW)?.id;

  test("from To review, the next due clip", () => {
    expect(after({ review: true })).toBe("c");
  });

  test("but not one finished today", () => {
    const finished = { c: { at: daysAgo(0, 9), missed: true } };
    expect(after({ review: true }, { finished })).toBe("d");
  });

  test("and with no connection only one on the device", () => {
    expect(after({ review: true }, { stored: new Set(["d"]) })).toBe("d");
  });

  test("with none due, the level's next", () => {
    expect(after({})).toBe("b");
    const finished = {
      c: { at: daysAgo(0, 9), missed: false },
      d: { at: daysAgo(0, 9), missed: false },
    };
    expect(after({ review: true }, { finished })).toBe("b");
  });

  test("a topic stays in it", () => {
    expect(after({ topic: "travel" })).toBe("c");
  });

  test("nothing but the clip just finished is nothing", () => {
    expect(after({}, { stored: new Set(["a"]) })).toBeUndefined();
  });
});

describe("missed", () => {
  const items = (more: Partial<Row>) => new Map([["a", row("a", 5, more)]]);

  test("the last attempt here says, practice included", () => {
    const after = { a: { at: daysAgo(1), missed: true } };
    expect(isMissed("a", items({ lastRating: "good" }), after)).toBe(true);
    const cleared = { a: { at: daysAgo(1), missed: false } };
    expect(isMissed("a", items({ lastRating: "again" }), cleared)).toBe(false);
  });

  test("a review since then, elsewhere, says by its rating", () => {
    const before = { a: { at: daysAgo(9), missed: false } };
    expect(isMissed("a", items({ lastRating: "again" }), before)).toBe(true);
    expect(isMissed("a", items({ lastRating: "hard" }), {})).toBe(false);
  });

  test("a clip with no row is not heard, so not missed", () => {
    const finished = { a: { at: daysAgo(1), missed: true } };
    expect(isMissed("a", new Map(), finished)).toBe(false);
  });
});

test("the reason says why", () => {
  const clips = [clip("a", 5), clip("b", 6)];
  const [a, b] = clips as [Clip, Clip];
  expect(reasonOf(a, clips, [], {}, NOW)).toBe("First clip");
  // What was heard at another level does not count.
  expect(reasonOf(a, clips, [row("other", 1)], {}, NOW)).toBe("First clip");
  expect(reasonOf(b, clips, [row("a", 1)], {}, NOW)).toBe("New");
  expect(
    reasonOf(a, clips, [row("a", 1, { lastRating: "again" })], {}, NOW),
  ).toBe("You missed some");
  expect(reasonOf(a, clips, [row("a", 1)], {}, NOW)).toBe("Heard yesterday");
});

test.each([
  [0, "today"],
  [1, "yesterday"],
  [2, "2 days ago"],
  [13, "13 days ago"],
  [14, "2 weeks ago"],
  [62, "8 weeks ago"],
  [63, "2 months ago"],
  [400, "13 months ago"],
  // A clock that was ahead.
  [-2, "today"],
])("%i days back reads %s", (days, words) => {
  expect(ago(Date.parse(daysAgo(days)), NOW)).toBe(words);
});

test("what is fetched ahead: five the rule would give, and five due", () => {
  const clips = Array.from({ length: 20 }, (_, i) =>
    clip(`c${String(i).padStart(2, "0")}`, 10 + i),
  );
  const paths = (ids: number[]) =>
    recordingsOf(ids.map((i) => clips[i] as Clip));
  expect(aheadOf(clips, [], {}, NOW)).toEqual(paths([0, 1, 2, 3, 4]));
  const due = [19, 18, 17, 16, 15, 14].map((i, n) =>
    row((clips[i] as Clip).id, 30, { dueAt: daysAgo(10 - n) }),
  );
  expect(aheadOf(clips, due, {}, NOW)).toEqual(
    paths([0, 1, 2, 3, 4, 19, 18, 17, 16, 15]),
  );
  // Fewer than five clips: each once.
  expect(aheadOf(clips.slice(0, 2), [], {}, NOW)).toEqual(paths([0, 1]));
  // Full clip, lines and spoken questions.
  expect(paths([0])).toEqual(["c00.mp4", "c00-1.mp4", "c00-q.mp4"]);
});

test("every clip of the app has a tile, named in the address", () => {
  for (const level of [1, 2, 3])
    for (const each of clipsOfLevel(level))
      expect(TOPICS).toContain(topicOf(each));
  expect(TOPICS.map((topic) => topic.slug)).toEqual([
    "food",
    "travel",
    "shopping",
    "health",
    "people",
    "free-time",
    "school-work",
    "weather-nature",
    "home-errands",
  ]);
  const office = clipById("hsk3-dialogue-office") as Clip;
  expect(topicOf(office).name).toBe("Home & errands");
  expect(() => topicOf({ topics: ["Nothing: Else"] })).toThrow("no tile");
});
