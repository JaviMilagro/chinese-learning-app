import { describe, expect, test, vi } from "vitest";
import {
  addToReview,
  answerMiss,
  answerRight,
  localDate,
  markKnown,
  promote,
  RIGHT_DAYS,
  rightDays,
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

// docs/srs.md, Right days. Noon of a day of March 2026, by the learner's clock.
const noon = (day: number) => new Date(2026, 2, day, 12);
const date = (day: number) => `2026-03-${String(day).padStart(2, "0")}`;
const dayOf = (day: number) => new Date(2026, 2, day).toISOString();

describe("right days", () => {
  // A word not started, answered right in Pairs on these days.
  const playedOn = (...days: number[]) =>
    days.reduce<SrsState>(
      (state, day) => answerRight(state, noon(day), "pairs") ?? state,
      NEW_STATE,
    );

  test("three of them master a word", () => {
    expect(RIGHT_DAYS).toBe(3);
  });

  test("the local date of an answer, to midnight", () => {
    expect(localDate(new Date(2026, 2, 9, 23, 59, 59, 999))).toBe("2026-03-09");
    expect(localDate(new Date(2026, 2, 10, 0, 0))).toBe("2026-03-10");
  });

  test("the first right day starts a word, due in 4 days and not rated", () => {
    expect(answerRight(NEW_STATE, noon(1), "bubbles")).toEqual({
      ...NEW_STATE,
      startedAt: noon(1).toISOString(),
      dueAt: dayOf(5),
      rightDates: [date(1)],
      missedDate: null,
      basedOn: null,
    });
  });

  test("a word gets one right day a day at most", () => {
    const one = playedOn(1);
    expect(answerRight(one, noon(1), "quiz")).toBeNull();
  });

  test("a further day before the first review keeps it 4 days away", () => {
    expect(playedOn(1, 3)).toMatchObject({
      rightDates: [date(1), date(3)],
      dueAt: dayOf(7),
      lastRating: null,
      reps: 0,
    });
  });

  test("Bubbles cannot give the third day, Pairs and the quiz can", () => {
    const two = playedOn(1, 2);
    expect(answerRight(two, noon(3), "bubbles")).toBeNull();
    for (const game of ["pairs", "quiz"] as const) {
      const third = answerRight(two, noon(3), game) as SrsState;
      expect(third).toMatchObject({
        rightDates: [date(1), date(2), date(3)],
        intervalDays: 21,
        reps: 1,
        lastRating: "good",
        lastReviewedAt: noon(3).toISOString(),
        dueAt: dayOf(24),
        masteredBy: "days",
        masteredOn: date(3),
      });
      expect(isMastered(third)).toBe(true);
      // Good at the check gives a longer interval, not 2 days.
      expect(schedule(third, "good", noon(24)).intervalDays).toBeGreaterThan(
        21,
      );
      expect(answerRight(third, noon(4), "pairs")).toBeNull();
    }
  });

  test("a rated word takes its day and keeps its schedule", () => {
    const rated = schedule(NEW_STATE, "good", noon(1));
    expect(answerRight(rated, noon(2), "bubbles")).toMatchObject({
      rightDates: [date(2)],
      dueAt: rated.dueAt,
      daysOnly: true,
    });
  });

  test("a word with a longer interval keeps it on the third day", () => {
    const long = item({
      reps: 4,
      intervalDays: 40,
      lastRating: "good",
      lastReviewedAt: noon(1).toISOString(),
      dueAt: dayOf(30),
      rightDates: [date(2), date(3)],
    });
    expect(answerRight(long, noon(4), "quiz")).toMatchObject({
      intervalDays: 40,
      dueAt: dayOf(30),
      daysOnly: true,
    });
  });

  test("a miss takes the days, and that day gives none back", () => {
    const missed = answerMiss(playedOn(1, 2), noon(3)) as SrsState;
    expect(missed).toMatchObject({
      rightDates: [],
      missedDate: date(3),
      dueAt: noon(3).toISOString(),
    });
    expect(answerRight(missed, noon(3), "pairs")).toBeNull();
    // It waits in Review: a later right day does not put it off.
    expect(answerRight(missed, noon(4), "pairs")).toMatchObject({
      rightDates: [date(4)],
      dueAt: missed.dueAt,
      daysOnly: true,
    });
  });

  test("a miss on a new word stores nothing", () => {
    expect(answerMiss(NEW_STATE, noon(1))).toBeNull();
  });

  test("a mastered word missed is due today and stays mastered", () => {
    const known = markKnown(NEW_STATE, 1, noon(1)) as SrsState;
    const missed = answerMiss(known, noon(2)) as SrsState;
    expect(isMastered(missed)).toBe(true);
    // How and when it was mastered goes with every later write.
    expect(missed).toMatchObject({ masteredBy: "known", masteredOn: date(1) });
    expect(missed.dueAt).toBe(noon(2).toISOString());
    // One already due keeps its date.
    expect(answerMiss(missed, noon(3))?.dueAt).toBe(missed.dueAt);
  });

  test("a mastery by days no longer rests on them once missed", () => {
    const missed = answerMiss(playedOn(1, 2, 3), noon(4)) as SrsState;
    expect(isMastered(missed)).toBe(true);
    expect(missed).toMatchObject({
      rightDates: [],
      masteredBy: "known",
      masteredOn: date(3),
    });
  });

  test("rated Again in Review, a word loses its days", () => {
    const again = schedule(playedOn(1, 2, 3), "again", noon(24));
    expect(rightDays(again)).toEqual([]);
    expect(again.missedDate).toBe(date(24));
    expect(promote(again, noon(24))).toBeNull();
  });

  test("three days and a short interval, from two devices, is mastered", () => {
    const merged = item({ rightDates: [date(1), date(2), date(3)] });
    expect(promote(merged, noon(5))).toMatchObject({
      intervalDays: 21,
      reps: 1,
      lastRating: "good",
      dueAt: dayOf(26),
    });
    expect(promote(item({ rightDates: [date(1)] }), noon(5))).toBeNull();
    expect(promote(NEW_STATE, noon(5))).toBeNull();
    // Days up to a miss do not count towards it.
    expect(promote({ ...merged, missedDate: date(1) }, noon(5))).toBeNull();
  });

  // A device cannot know the true date, so it takes no date it has passed.
  test("a clock set back gives no second day", () => {
    const one = playedOn(5);
    expect(answerRight(one, noon(4), "pairs")).toBeNull();
    const missed = answerMiss(one, noon(6)) as SrsState;
    expect(answerRight(missed, noon(5), "pairs")).toBeNull();
    // Nor does a miss by such a clock bring back an older date.
    expect(answerMiss(missed, noon(2))?.missedDate).toBe(date(6));
  });

  test("a change of time zone: west gives no second day, east the next", () => {
    // 06:00 UTC on 10 March is the 10th in Tokyo and still the 9th in Hawaii.
    const morning = new Date("2026-03-09T21:00:00Z");
    vi.stubEnv("TZ", "Asia/Tokyo");
    const one = answerRight(NEW_STATE, morning, "pairs") as SrsState;
    expect(one.rightDates).toEqual([date(10)]);
    vi.stubEnv("TZ", "Pacific/Honolulu");
    expect(answerRight(one, morning, "pairs")).toBeNull();
    vi.stubEnv("TZ", "Pacific/Auckland");
    expect(
      answerRight(one, new Date("2026-03-10T12:00:00Z"), "pairs")?.rightDates,
    ).toEqual([date(10), date(11)]);
    vi.unstubAllEnvs();
  });
});

describe("words I know", () => {
  test("a word is mastered, due 21 to 60 days ahead by its place", () => {
    expect(markKnown(NEW_STATE, 40, noon(1))).toMatchObject({
      startedAt: noon(1).toISOString(),
      intervalDays: 21,
      reps: 1,
      lastRating: "good",
      dueAt: dayOf(22),
      masteredBy: "known",
      masteredOn: date(1),
    });
    const perDay = new Map<number, number>();
    for (let rank = 1; rank <= 100; rank++) {
      const days = markKnown(NEW_STATE, rank, noon(1))?.intervalDays ?? 0;
      perDay.set(days, (perDay.get(days) ?? 0) + 1);
    }
    expect([Math.min(...perDay.keys()), Math.max(...perDay.keys())]).toEqual([
      21, 60,
    ]);
    expect(new Set(perDay.values())).toEqual(new Set([2, 3]));
  });

  test("a word already started keeps its schedule", () => {
    expect(markKnown(item({}), 1, noon(1))).toBeNull();
  });
});
