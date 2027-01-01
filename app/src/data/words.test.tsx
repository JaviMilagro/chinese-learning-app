// docs/srs.md, Right days, and "Words I know": what answering stores, on the
// device and on the server.

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { wordsToAsk } from "../lib/known";
import { rightDays } from "../lib/srs";
import { wordsOfLevel } from "../lib/words";
import {
  answerWord,
  confirmKnown,
  dismissReady,
  storeKnown,
  undoKnown,
  useReady,
  useReviewItems,
  useWordsMemory,
} from "./functions";
import { currentLearner } from "./learner";
import { signIn } from "./fake-supabase";
import type { ReviewRow } from "./rows";
import { onboarded, setUpShell, signInOnboarded } from "./test-shell";

const shell = setUpShell("words");
const cards = [...(await wordsOfLevel(1)), ...(await wordsOfLevel(2))];
const level = cards
  .filter((c) => c.level === 2 && !c.sense)
  .sort((a, b) => a.rank - b.rank);
const word = level[0] as (typeof cards)[number];

const app = () =>
  renderHook(() => ({
    items: useReviewItems("word"),
    memory: useWordsMemory(),
    ready: useReady(2, cards),
  })).result;
type App = ReturnType<typeof app>;

async function start(highest = 3) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 2, 1, 12));
  await signInOnboarded(shell);
  if (highest !== 3)
    shell.server.profiles.set(shell.me, {
      ...onboarded(),
      highest_unlocked_level: highest,
    });
  const result = app();
  await waitFor(() => {
    expect(result.current.items).toBeDefined();
    expect(result.current.memory).toBeDefined();
  });
  return result;
}

// The clock moves, and the session with it: a token lasts an hour.
async function moveTo(time: Date) {
  vi.setSystemTime(time);
  await signInOnboarded(shell);
}

const answer = (right: boolean, game: "bubbles" | "pairs" | "quiz" = "pairs") =>
  act(() => answerWord(word, right, game));
const row = () => shell.server.items(shell.me).get(`word ${word.id}`);
const item = (result: App) =>
  result.current.items?.find((i) => i.itemKey === word.id);
const sent = () =>
  waitFor(async () => {
    expect(await (await currentLearner()).outbox.unsent()).toEqual([]);
  });

test("an answer still waiting when somebody else signs in is not stored", async () => {
  await start();
  const learner = await currentLearner();
  let release = () => {};
  const record = vi.spyOn(learner, "record").mockReturnValueOnce(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  const first = answerWord(word, true, "pairs");
  const second = answerWord(level[1] as typeof word, true, "pairs");
  await act(() => signIn(shell.client, "somebody-else"));
  release();
  await act(async () => {
    await Promise.all([first, second]);
  });
  expect(record).toHaveBeenCalledTimes(1);
});

test("an answer is kept as it is given, under its own date", async () => {
  const result = await start();
  vi.setSystemTime(new Date(2026, 2, 1, 23, 59, 59));
  shell.server.state.down = true;
  await answer(true);
  expect(item(result)).toMatchObject({ rightDates: ["2026-03-01"] });
  expect(row()).toBeUndefined();
  // Sent the next day, after a restart: the date is the answer's.
  shell.restart();
  await moveTo(new Date(2026, 2, 2, 8));
  shell.server.state.down = false;
  dispatchEvent(new Event("online"));
  await waitFor(() => {
    expect(row()?.right_dates).toEqual(["2026-03-01"]);
  });
});

test("answers given just before and after midnight are two days", async () => {
  const result = await start();
  vi.setSystemTime(new Date(2026, 2, 1, 23, 59, 59));
  await answer(true);
  vi.setSystemTime(new Date(2026, 2, 2, 0, 0, 1));
  await answer(true);
  expect(item(result)?.rightDates).toEqual(["2026-03-01", "2026-03-02"]);
});

test("three days of playing master a word, not Bubbles the third", async () => {
  const result = await start();
  await answer(true, "bubbles");
  await moveTo(new Date(2026, 2, 2, 12));
  await answer(true, "quiz");
  await moveTo(new Date(2026, 2, 3, 12));
  await answer(true, "bubbles");
  expect(item(result)?.intervalDays).toBe(0);
  await answer(true, "pairs");
  await sent();
  expect(row()).toMatchObject({
    interval_days: 21,
    last_rating: "good",
    right_dates: ["2026-03-01", "2026-03-02", "2026-03-03"],
    mastered_by: "days",
    mastered_on: "2026-03-03",
  });
  // A miss takes the days and leaves it mastered.
  await moveTo(new Date(2026, 2, 4, 12));
  await answer(false);
  await sent();
  expect(row()).toMatchObject({
    interval_days: 21,
    mastered_by: "known",
    mastered_on: "2026-03-03",
    missed_date: "2026-03-04",
    right_dates: [],
  });
});

test("a new word missed gets no day that day, also after a restart", async () => {
  await start();
  await answer(false);
  shell.restart();
  const result = app();
  await waitFor(() => {
    expect(result.current.memory?.missed?.ids).toEqual([word.id]);
  });
  await answer(true);
  await sent();
  expect(row()).toBeUndefined();
  await moveTo(new Date(2026, 2, 2, 12));
  await answer(true);
  await sent();
  expect(row()?.right_dates).toEqual(["2026-03-02"]);
});

test("a row two devices gave three days is mastered when read", async () => {
  await start();
  await answer(true);
  await sent();
  shell.server.items(shell.me).set(`word ${word.id}`, {
    ...(row() as ReviewRow),
    right_dates: ["2026-02-27", "2026-02-28", "2026-03-01"],
  });
  shell.restart();
  const result = app();
  await waitFor(() => {
    expect(row()?.interval_days).toBe(21);
  });
  await waitFor(() => {
    expect(item(result)?.intervalDays).toBe(21);
  });
  expect(
    rightDays(item(result) as NonNullable<ReturnType<typeof item>>),
  ).toHaveLength(3);
});

// Ten words of "Words I know", from the one at `from`.
const screenAt = (from: number) => level.slice(from, from + 10);
const storedWords = () => [...shell.server.items(shell.me).keys()].length;

test("a screen of known words waits for the next, and can be undone", async () => {
  const result = await start();
  const [first, second] = [screenAt(0), screenAt(10)];
  const unknown = new Set([(first[3] as typeof word).id]);
  await act(() => confirmKnown(2, first, unknown));
  expect(result.current.memory?.pending?.known).toHaveLength(9);
  expect(result.current.items).toEqual([]);
  await act(() => undoKnown());
  await act(() => storeKnown());
  expect(result.current.items).toEqual([]);
  expect(result.current.memory).toMatchObject({ asked: [], pending: null });

  await act(() => confirmKnown(2, first, unknown));
  await act(() => confirmKnown(2, second, new Set()));
  await sent();
  expect(storedWords()).toBe(9);
  await act(() => storeKnown());
  await sent();
  expect(storedWords()).toBe(19);
  expect(result.current.memory).toMatchObject({
    asked: [...unknown],
    pending: null,
  });
  expect(
    shell.server.items(shell.me).get(`word ${(first[0] as typeof word).id}`),
  ).toMatchObject({ interval_days: 22, last_rating: "good", reps: 1 });
  const left = wordsToAsk(
    cards,
    2,
    result.current.items ?? [],
    result.current.memory as NonNullable<App["current"]["memory"]>,
  );
  expect(left).toHaveLength(level.length - 20);
});

test("Ready shows at 90 % of the level until it is closed", async () => {
  const result = await start(2);
  // 178 of the 197 words of HSK 2.
  for (let from = 0; from < 178; from += 10)
    await act(() =>
      confirmKnown(2, level.slice(from, Math.min(from + 10, 178)), new Set()),
    );
  expect(result.current.ready).toBe(false);
  await act(() => storeKnown());
  expect(result.current.ready).toBe(true);
  await act(() => dismissReady(2));
  expect(result.current.ready).toBe(false);
}, 60_000);

test("Ready does not show where the next level is open", async () => {
  const result = await start(3);
  await act(() => confirmKnown(2, level, new Set()));
  await act(() => storeKnown());
  expect(result.current.ready).toBe(false);
}, 60_000);

// docs/srs.md, "Words I know": the words were marked when the button was
// tapped, however late the screen is stored.
test("a screen stored days later counts from its button", async () => {
  await start();
  await act(() => confirmKnown(2, level.slice(0, 10), new Set()));
  await moveTo(new Date(2026, 2, 5, 12));
  await act(() => storeKnown());
  await sent();
  expect(row()).toMatchObject({
    mastered_on: "2026-03-01",
    started_at: expect.stringContaining("2026-03-01") as string,
  });
});
