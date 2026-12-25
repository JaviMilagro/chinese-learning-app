import { describe, expect, test } from "vitest";
import {
  addToReview,
  formatDays,
  formatDue,
  isMastered,
  listeningRating,
  NEW_STATE,
  previewIntervals,
  pullForward,
  requeue,
  schedule,
  status,
  traceNeededHelp,
  writingRating,
  type SrsState,
} from "./srs";

// Built from local parts, so the tests hold in any time zone.
const now = new Date(2026, 2, 10, 15, 30);
const midnight = (day: number) => new Date(2026, 2, day).toISOString();

const item = (changes: Partial<SrsState>): SrsState => ({
  ...NEW_STATE,
  startedAt: "2026-01-01T00:00:00.000Z",
  ...changes,
});
const learned = (intervalDays: number, ease = 2.5) =>
  item({ reps: 1, intervalDays, ease });

describe("docs/srs.md, Next review", () => {
  // Worked examples: again, hard, good, easy.
  test.each([
    ["new item", NEW_STATE, [1, 1, 2, 4]],
    ["interval 2, ease 2.5", learned(2), [1, 3, 5, 7]],
    ["interval 4, ease 2.5", learned(4), [1, 5, 10, 13]],
    ["interval 10, ease 2.35", learned(10, 2.35), [1, 12, 24, 31]],
    [
      "lapsed item",
      item({ intervalDays: 1, ease: 2.3, lapses: 1 }),
      [1, 1, 2, 4],
    ],
  ])("%s", (_, state, [again, hard, good, easy]) => {
    expect(previewIntervals(state)).toEqual({ again, hard, good, easy });
  });

  test("rounds half up, also where floating point falls short", () => {
    expect(previewIntervals(learned(5, 1.3)).good).toBe(7); // 6.5
    expect(previewIntervals(learned(25, 2.3)).good).toBe(58); // 57.5
  });

  test("a next interval is always longer than the last", () => {
    expect(previewIntervals(learned(1, 1.3))).toMatchObject({
      hard: 2,
      good: 2,
      easy: 3,
    });
  });

  test("intervals stop at 180 days", () => {
    expect(previewIntervals(learned(170))).toEqual({
      again: 1,
      hard: 180,
      good: 180,
      easy: 180,
    });
  });

  test("ease stays between 1.3 and 2.8", () => {
    expect(schedule(learned(4, 1.4), "again", now).ease).toBe(1.3);
    expect(schedule(learned(4, 1.35), "hard", now).ease).toBe(1.3);
    expect(schedule(learned(4, 2.7), "easy", now).ease).toBe(2.8);
  });

  test("Hard lowers the ease by 0.15 and Good leaves it", () => {
    expect(schedule(learned(4), "hard", now).ease).toBe(2.35);
    expect(schedule(learned(4), "good", now).ease).toBe(2.5);
  });

  // docs/srs.md, State per item: lastReviewedAt never goes back.
  test.each([
    "2026-03-20T10:00:00.000Z",
    // The same millisecond as `now`, with the server's microseconds.
    now.toISOString().replace("Z", "456Z"),
  ])("a clock behind %s keeps it", (last) => {
    const state = { ...learned(4), lastReviewedAt: last };
    expect(schedule(state, "good", now).lastReviewedAt).toBe(last);
  });

  test("a later review moves lastReviewedAt on", () => {
    const state = {
      ...learned(4),
      lastReviewedAt: "2026-03-01T10:00:00.000Z",
    };
    expect(schedule(state, "good", now).lastReviewedAt).toBe(now.toISOString());
  });

  test("a lapse is counted only for a learned item", () => {
    const lapsed = schedule(learned(10), "again", now);
    expect(lapsed).toMatchObject({ reps: 0, lapses: 1, ease: 2.3 });
    expect(schedule(lapsed, "again", now).lapses).toBe(1);
    expect(schedule(NEW_STATE, "again", now).lapses).toBe(0);
  });

  test("a rating records when, and is due at the start of that day", () => {
    expect(schedule(NEW_STATE, "easy", now)).toEqual({
      reps: 1,
      intervalDays: 4,
      ease: 2.65,
      lapses: 0,
      startedAt: now.toISOString(),
      lastRating: "easy",
      lastReviewedAt: now.toISOString(),
      dueAt: midnight(14),
      basedOn: null,
    });
    expect(schedule(learned(2), "good", now).startedAt).toBe(
      "2026-01-01T00:00:00.000Z",
    );
  });
});

describe("docs/srs.md, Status", () => {
  const later = midnight(20);
  test.each([
    ["new", NEW_STATE],
    ["mistake", item({ lastRating: "again", dueAt: midnight(1) })],
    ["mistake", item({ lastRating: "hard", intervalDays: 30 })],
    ["due", item({ lastRating: "good", dueAt: midnight(10) })],
    ["due", item({ lastRating: "good", intervalDays: 30, dueAt: midnight(1) })],
    ["mastered", item({ lastRating: "good", intervalDays: 21, dueAt: later })],
    ["learning", item({ lastRating: "good", intervalDays: 20, dueAt: later })],
    ["learning", item({})],
  ])("%s", (expected, state) => {
    expect(status(state, now)).toBe(expected);
  });

  test("an item is due from its moment of midnight", () => {
    const state = item({ lastRating: "good", dueAt: midnight(11) });
    expect(status(state, new Date(2026, 2, 11))).toBe("due");
    expect(status(state, new Date(2026, 2, 10, 23, 59, 59, 999))).toBe(
      "learning",
    );
  });

  test("progress counts mastered from 21 days, whatever the status", () => {
    expect(isMastered(item({ intervalDays: 21, lastRating: "hard" }))).toBe(
      true,
    );
    expect(isMastered(item({ intervalDays: 20 }))).toBe(false);
  });
});

describe("docs/srs.md, Vocabulary Learn and Word quiz", () => {
  test("Add to review starts an item, unrated, due tomorrow", () => {
    expect(addToReview(NEW_STATE, now)).toEqual({
      ...NEW_STATE,
      startedAt: now.toISOString(),
      dueAt: midnight(11),
      basedOn: null,
    });
    const started = learned(10);
    expect(addToReview(started, now)).toBe(started);
  });

  test("a quiz miss becomes due now and changes nothing else", () => {
    const state = item({
      reps: 2,
      intervalDays: 10,
      lastReviewedAt: "2026-03-01T10:00:00.123456+00:00",
      dueAt: midnight(20),
    });
    expect(pullForward(state, now)).toEqual({
      ...state,
      dueAt: now.toISOString(),
      // The state it was computed from (docs/srs.md, State per item).
      basedOn: "2026-03-01T10:00:00.123456+00:00",
    });
  });

  test("a quiz never schedules an unseen word or delays a due one", () => {
    const due = item({ dueAt: midnight(1) });
    expect(pullForward(due, now)).toBe(due);
    expect(pullForward(NEW_STATE, now)).toBe(NEW_STATE);
  });
});

describe("docs/srs.md, Writing", () => {
  test.each([
    [0, false, false, "easy"],
    [0, false, true, "good"],
    [1, false, false, "good"],
    [2, false, false, "good"],
    [1, false, true, "hard"],
    [2, false, true, "hard"],
    [3, false, false, "hard"],
    [4, false, true, "hard"],
    [5, false, false, "again"],
    [0, true, false, "again"],
  ])(
    "%i mistakes, gave up %s, help %s: %s",
    (recallMistakes, gaveUp, helped, rating) => {
      expect(
        writingRating({ recallMistakes, gaveUp, traceNeededHelp: helped }),
      ).toBe(rating);
    },
  );

  test.each([
    [0, false, 2, false],
    [1, false, 0, true],
    [0, true, 0, true],
    [0, false, 3, true],
  ])(
    "trace help: %i hints, animation %s, %i mistakes: %s",
    (autoHints, animationPlayedAfterStart, mistakes, helped) => {
      expect(
        traceNeededHelp({ autoHints, animationPlayedAfterStart, mistakes }),
      ).toBe(helped);
    },
  );
});

describe("docs/srs.md, Listening", () => {
  test.each([
    [1, 0, false, "again"],
    [0, 3, false, "hard"],
    [0, 3, true, "hard"],
    [0, 1, false, "good"],
    [0, 2, false, "good"],
    [0, 0, true, "good"],
    [0, 0, false, "easy"],
  ] as const)(
    "%i missed, stage %i, slow %s: %s",
    (missedQuestions, transcriptStage, slowSpeed, rating) => {
      expect(
        listeningRating({ missedQuestions, transcriptStage, slowSpeed }),
      ).toBe(rating);
    },
  );
});

describe("docs/vocabulary.md, In-session re-queuing", () => {
  test("an Again card returns after 3 more cards, or last", () => {
    expect(requeue(["a", "b", "c", "d", "e"], 0)).toEqual([
      "a",
      "b",
      "c",
      "d",
      "a",
      "e",
    ]);
    expect(requeue(["a", "b"], 0)).toEqual(["a", "b", "a"]);
    expect(requeue(["a"], 0)).toEqual(["a", "a"]);
  });

  test("a card is retried at most 3 times", () => {
    let queue: readonly string[] = ["a"];
    for (let i = 0; i < queue.length; i += 1) queue = requeue(queue, i);
    expect(queue).toEqual(["a", "a", "a", "a"]);
  });

  test("an index outside the queue is an error", () => {
    expect(() => requeue([], 0)).toThrow(RangeError);
  });
});

describe("docs/vocabulary.md, Due-date wording", () => {
  test.each([
    [midnight(9), "today"],
    [midnight(10), "today"],
    [midnight(11), "tomorrow"],
    [midnight(14), "in 4 days"],
  ])("%s", (dueAt, words) => {
    expect(formatDue(dueAt, now)).toBe(words);
  });

  test("tomorrow is the next calendar day, however late", () => {
    const dueAt = new Date(2026, 2, 11, 20).toISOString();
    expect(formatDue(dueAt, now)).toBe("tomorrow");
  });

  test("a rating button words its days the same way", () => {
    const days = previewIntervals(NEW_STATE);
    expect(formatDays(days.again)).toBe("tomorrow");
    expect(formatDays(days.easy)).toBe("in 4 days");
    expect(formatDays(0)).toBe("today");
  });

  test("counts calendar days across a clock change", () => {
    // vite.config.ts sets a zone whose clocks change on 29 March 2026.
    const before = new Date(2026, 2, 28);
    const after = new Date(2026, 2, 30);
    expect(before.getTimezoneOffset()).not.toBe(after.getTimezoneOffset());
    expect(formatDue(after.toISOString(), before)).toBe("in 2 days");
  });
});
