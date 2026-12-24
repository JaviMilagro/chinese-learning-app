import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { NEW_STATE, schedule } from "../lib/srs";
import { fakeSupabase, signIn } from "./fake-supabase";
import {
  putReviews,
  saveCharacters,
  saveWords,
  setLevel,
  useProfile,
  useReviewItems,
} from "./functions";
import { currentLearner, followSession } from "./learner";
import type { ReviewRow, ReviewUpdate } from "./rows";
import { createSupabase, missingSettings } from "./supabase";

let server: ReturnType<typeof fakeSupabase>;
let client: ReturnType<typeof createSupabase>;
let stop: () => void;
let run = 0;
let me = "";

const row = (key: string, more: Partial<ReviewRow> = {}): ReviewRow => ({
  kind: "word",
  item_key: key,
  level: 1,
  source: "level",
  saved_at: null,
  saved_at_level: null,
  snapshot: null,
  started_at: "2026-03-01T10:00:00.123456+00:00",
  reps: 1,
  interval_days: 2,
  ease: 2.5,
  lapses: 0,
  last_rating: "good",
  last_reviewed_at: "2026-03-01T10:00:00.123456+00:00",
  due_at: "2026-03-03T00:00:00+00:00",
  ...more,
});
const seed = (userId: string, rows: ReviewRow[]) => {
  for (const r of rows) server.items(userId).set(`${r.kind} ${r.item_key}`, r);
};
const profileOf = (name: string) => ({
  display_name: name,
  hsk_level: 1,
  highest_unlocked_level: 3,
  onboarded: true,
});
const app = () =>
  renderHook(() => ({
    profile: useProfile(),
    words: useReviewItems("word"),
    characters: useReviewItems("character"),
  })).result;
const unsent = async () => (await currentLearner()).outbox.unsent();

beforeEach(async () => {
  server = fakeSupabase();
  me = `learner-${String(++run)}`;
  server.profiles.set(me, profileOf("Ana"));
  seed(me, [row("爱|ài")]);
  client = createSupabase();
  stop = followSession(client);
  await signIn(client, me);
});
afterEach(() => {
  act(() => {
    stop();
  });
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

// docs/contracts/app.md, Data functions.
test("the profile and the items are read, under the app's names", async () => {
  const result = app();
  await waitFor(() => {
    expect(result.current.words).toHaveLength(1);
  });
  expect(result.current.profile).toEqual({
    name: "Ana",
    hskLevel: 1,
    highestUnlockedLevel: 3,
    onboarded: true,
  });
  expect(result.current.words?.[0]).toMatchObject({
    itemKey: "爱|ài",
    intervalDays: 2,
    lastReviewedAt: "2026-03-01T10:00:00.123456+00:00",
  });
  expect(result.current.characters).toEqual([]);
});

// docs/contracts/app.md, Offline.
test("a review shows at once and is sent when the server is back", async () => {
  const result = app();
  await waitFor(() => {
    expect(result.current.words).toHaveLength(1);
  });
  server.state.down = true;
  const state = schedule(NEW_STATE, "good", new Date());
  const update: ReviewUpdate = {
    ...state,
    kind: "word",
    itemKey: "八|bā",
    level: 1,
  };
  await act(() => putReviews([update]));
  await waitFor(() => {
    expect(result.current.words).toHaveLength(2);
  });
  expect(await unsent()).toHaveLength(1);

  server.state.down = false;
  dispatchEvent(new Event("online"));
  await waitFor(async () => {
    expect(await unsent()).toEqual([]);
  });
  const call = server.calls.find((c) => c.path.endsWith("put_reviews"));
  expect(call?.body).toEqual({
    p_items: [
      {
        kind: "word",
        item_key: "八|bā",
        level: 1,
        started_at: state.startedAt,
        reps: 1,
        interval_days: 2,
        ease: 2.5,
        lapses: 0,
        last_rating: "good",
        last_reviewed_at: state.lastReviewedAt,
        due_at: state.dueAt,
      },
    ],
  });
  expect(result.current.words).toHaveLength(2);
});

// The coordinator's rule: a phone whose clock ran ahead must not keep its own
// time, or it could overwrite a newer review from another device.
test("after an upload the local row is what the server stored", async () => {
  const result = app();
  await waitFor(() => {
    expect(result.current.words).toHaveLength(1);
  });
  const ahead = "2099-01-01T00:00:00.000Z";
  const [word] = result.current.words ?? [];
  if (!word) throw new Error("no word");
  await act(() => putReviews([{ ...word, lastReviewedAt: ahead }]));
  await waitFor(async () => {
    expect(await unsent()).toEqual([]);
  });
  await waitFor(() => {
    expect(result.current.words?.[0]?.lastReviewedAt).not.toBe(ahead);
  });
  expect(result.current.words?.[0]?.lastReviewedAt).toBe(
    server.items(me).get("word 爱|ài")?.last_reviewed_at,
  );
});

test("saved words and characters show at once and are stored", async () => {
  const result = app();
  await waitFor(() => {
    expect(result.current.words).toHaveLength(1);
  });
  server.state.down = true;
  await act(() =>
    saveWords(
      [
        { itemKey: "爱|ài", level: 1 },
        { itemKey: "辣|là", level: 4, snapshot: { word: "辣" } },
      ],
      "talk",
    ),
  );
  await act(() => saveCharacters([{ itemKey: "辣", level: 4 }], "test"));
  await waitFor(() => {
    expect(result.current.characters).toHaveLength(1);
  });
  // A word already in review keeps its schedule.
  expect(result.current.words?.[0]).toMatchObject({
    source: "saved_from_talk",
    reps: 1,
    savedAtLevel: 1,
  });
  expect(result.current.words?.[1]).toMatchObject({
    startedAt: null,
    snapshot: { word: "辣" },
  });

  server.state.down = false;
  dispatchEvent(new Event("online"));
  await waitFor(async () => {
    expect(await unsent()).toEqual([]);
  });
  expect(server.items(me).size).toBe(3);
  expect(result.current.characters?.[0]).toMatchObject({
    source: "saved_from_test",
    savedAt: "2026-03-01T00:00:00+00:00",
  });
});

test("a level change shows at once; a refused one goes back", async () => {
  const result = app();
  await waitFor(() => {
    expect(result.current.profile).toBeDefined();
  });
  await act(() => setLevel(2));
  await waitFor(async () => {
    expect(await unsent()).toEqual([]);
  });
  expect(result.current.profile?.hskLevel).toBe(2);
  expect(server.profiles.get(me)?.hsk_level).toBe(2);

  server.state.refuse = "level_locked";
  await act(() => setLevel(3));
  await waitFor(async () => {
    expect(await (await currentLearner()).outbox.refused()).toMatchObject([
      { fn: "set_level", reason: "level_locked" },
    ]);
  });
  await waitFor(() => {
    expect(result.current.profile?.hskLevel).toBe(2);
  });
});

test("an empty list queues nothing", async () => {
  await act(async () => {
    await putReviews([]);
    await saveWords([], "talk");
  });
  expect(server.calls.filter((c) => c.path.includes("/rpc/"))).toEqual([]);
});

test("another learner sees only their own, and yours is kept", async () => {
  const result = app();
  await waitFor(() => {
    expect(result.current.words).toHaveLength(1);
  });
  const other = `${me}-other`;
  server.profiles.set(other, profileOf("Bea"));
  await act(() => signIn(client, other));
  await waitFor(() => {
    expect(result.current.profile?.name).toBe("Bea");
  });
  expect(result.current.words).toEqual([]);

  // Back again, with no connection: the saved rows are there.
  server.state.down = true;
  await act(() => signIn(client, me));
  await waitFor(() => {
    expect(result.current.words).toHaveLength(1);
  });
  expect(result.current.profile?.name).toBe("Ana");
});

test("more rows than one answer holds are all read", async () => {
  seed(
    me,
    Array.from({ length: 1200 }, (_, i) => row(`w${String(i)}`)),
  );
  const result = app();
  await waitFor(() => {
    expect(result.current.words).toHaveLength(1201);
  });
  server.calls.length = 0;
  const many = result.current.words?.slice(0, 120) ?? [];
  await act(() => putReviews(many));
  await waitFor(async () => {
    expect(await unsent()).toEqual([]);
  });
  // Read back in groups that fit in a URL.
  expect(server.calls.filter((c) => c.method === "GET")).toHaveLength(3);
});

test("without a learner there is nothing to write to", async () => {
  act(() => {
    stop();
  });
  await expect(setLevel(2)).rejects.toThrow("nobody is signed in");
});

test("a missing setting is named", () => {
  expect(missingSettings()).toEqual([]);
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
  expect(missingSettings()).toEqual(["VITE_SUPABASE_PUBLISHABLE_KEY"]);
  expect(createSupabase).toThrow("VITE_SUPABASE_PUBLISHABLE_KEY");
});
