import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { NEW_STATE, schedule } from "../lib/srs";
import { useRefused } from "./account";
import { expireSession, fakeSupabase, signIn } from "./fake-supabase";
import {
  putReviews,
  saveCharacters,
  saveSuggestedWords,
  saveWords,
  setLevel,
  useProfile,
  useReviewItems,
  type Profile,
  type ReviewItem,
} from "./functions";
import {
  currentLearner,
  currentView,
  followSession,
  subscribeView,
} from "./learner";
import { openOutbox } from "./outbox";
import type { ReviewUpdate } from "./functions";
import { viewOf, type ReviewRow } from "./rows";
import {
  createSupabase,
  SESSION_KEY,
  settingProblems,
  storedUserId,
} from "./supabase";

let server: ReturnType<typeof fakeSupabase>;
let client: ReturnType<typeof createSupabase>;
let stop: () => Promise<void>;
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
afterEach(async () => {
  await act(() => stop());
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

// A test's page goes after it: nothing it started may still be on the way.
test("stopping resolves once a learner still opening has opened", async () => {
  await act(() => stop());
  const added = vi.spyOn(globalThis, "addEventListener");
  stop = followSession(client);
  await act(() => stop());
  // The outbox's and the learner's, which each add one as they open.
  expect(added.mock.calls.filter(([type]) => type === "online")).toHaveLength(
    2,
  );
  added.mockRestore();
});

const anotherSignsIn = async (result: ReturnType<typeof app>) => {
  const other = `${me}-other`;
  server.profiles.set(other, profileOf("Bea"));
  await act(() => signIn(client, other));
  await waitFor(() => {
    expect(result.current.profile?.name).toBe("Bea");
  });
};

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
        right_dates: [],
        missed_date: null,
        based_on: null,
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
  // The screen reads the server's rows a moment after the queue is empty.
  await waitFor(() => {
    expect(result.current.characters?.[0]?.savedAt).toBe(
      "2026-03-01T00:00:00+00:00",
    );
  });
  // The server kept the schedule of the word in review, and the snapshot.
  expect(result.current.words?.[0]).toMatchObject({
    source: "saved_from_talk",
    reps: 1,
    startedAt: "2026-03-01T10:00:00.123456+00:00",
  });
  expect(result.current.words?.[1]).toMatchObject({ snapshot: { word: "辣" } });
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

  // The server has locked the level since the profile was read.
  server.profiles.set(me, { ...profileOf("Ana"), highest_unlocked_level: 2 });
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
  await anotherSignsIn(result);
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
    void stop();
  });
  await expect(setLevel(2)).rejects.toThrow("nobody is signed in");
});

test("a setting that is missing or wrong is named", () => {
  expect(settingProblems()).toEqual([]);
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
  expect(settingProblems()).toEqual([
    "VITE_SUPABASE_PUBLISHABLE_KEY is missing",
  ]);
  expect(createSupabase).toThrow("VITE_SUPABASE_PUBLISHABLE_KEY");
});

test.each([
  ["https://abcd.supabase.co", []],
  ["http://localhost:54321", []],
  ["http://127.0.0.1:54321", []],
  ["http://[::1]:54321", []],
  ["https://abcd.supabase.co/", []],
  [
    "https://abcd.supabase.co/rest/v1",
    ["VITE_SUPABASE_URL is not an https address without a path"],
  ],
  [
    "abcd.supabase.co",
    ["VITE_SUPABASE_URL is not an https address without a path"],
  ],
  [
    "http://abcd.supabase.co",
    ["VITE_SUPABASE_URL is not an https address without a path"],
  ],
  ["", ["VITE_SUPABASE_URL is missing"]],
])("the server address %j", (url, problems) => {
  vi.stubEnv("VITE_SUPABASE_URL", url);
  expect(settingProblems()).toEqual(problems);
});

test("a stored session that cannot be read is nobody", () => {
  localStorage.setItem(SESSION_KEY, "{cut off");
  expect(storedUserId()).toBeNull();
});

const loaded = async () => {
  const result = app();
  await waitFor(() => {
    expect(result.current.words?.length).toBeGreaterThan(0);
  });
  return result;
};
const sentAll = () =>
  waitFor(async () => {
    expect(await unsent()).toEqual([]);
  });
const firstWord = (words: ReviewItem[] | undefined) => {
  const [word] = words ?? [];
  if (!word) throw new Error("no word");
  return word;
};
const itemsSent = (fn: string) =>
  (
    server.calls.find((c) => c.path.endsWith(fn))?.body as {
      p_items: Record<string, unknown>[];
    }
  ).p_items;

// The server refuses to name a row twice, and would be asked again for ever.
test("an item rated twice in one call is sent once, as last rated", async () => {
  const result = await loaded();
  const word = firstWord(result.current.words);
  await act(() =>
    putReviews([
      { ...word, reps: 2 },
      { ...word, reps: 3 },
    ]),
  );
  await sentAll();
  expect(itemsSent("put_reviews")).toMatchObject([{ reps: 3 }]);
  expect(server.items(me).get("word 爱|ài")?.reps).toBe(3);
});

test("an item saved twice in one call is sent once", async () => {
  const item = { itemKey: "辣|là", level: 4 };
  await act(() => saveWords([item, item], "talk"));
  await sentAll();
  expect(itemsSent("save_items")).toHaveLength(1);
});

test("a suggested word is saved as its card, or with what there is to show", async () => {
  const word = (text: string, pinyin: string, level: number) => ({
    word: text,
    pinyin,
    level,
    meanings: ["m"],
  });
  await act(() =>
    saveSuggestedWords(
      [
        word("茶", "chá", 1),
        // Above the highest level with cards.
        word("火锅", "huǒguō", 4),
        // The same characters read another way are not the card.
        word("喝", "hè", 1),
      ],
      "test",
    ),
  );
  await sentAll();
  const sent = itemsSent("save_items");
  expect(sent).toMatchObject([
    { item_key: "茶|chá" },
    { item_key: "火锅|huǒguō", snapshot: { word: "火锅", pinyin: "huǒguō" } },
    { item_key: "喝|hè", snapshot: { word: "喝", pinyin: "hè" } },
  ]);
  expect(sent[0]).not.toHaveProperty("snapshot.word");
});

// A time cut to milliseconds would be older than the stored one, and skipped.
test("the server's microseconds are sent back as they came", async () => {
  const result = await loaded();
  const word = firstWord(result.current.words);
  await act(() => putReviews([word]));
  await sentAll();
  expect(itemsSent("put_reviews")).toMatchObject([
    { last_reviewed_at: "2026-03-01T10:00:00.123456+00:00" },
  ]);
});

const changesLevel = async (result: ReturnType<typeof app>) => {
  await act(() => setLevel(2));
  await waitFor(() => {
    expect(result.current.profile?.hskLevel).toBe(2);
  });
  expect(await unsent()).toHaveLength(1);
};

test("a level change shows before it is sent", async () => {
  const result = await loaded();
  server.state.down = true;
  await changesLevel(result);
});

test("an unsent change keeps what the server would keep", async () => {
  seed(me, [
    row("早|zǎo", {
      source: "saved_from_test",
      saved_at: "2026-02-01T00:00:00+00:00",
      saved_at_level: 1,
    }),
  ]);
  const result = await loaded();
  // In the device's order, which is by key.
  const [early, love] = result.current.words ?? [];
  if (!love || !early) throw new Error("two words expected");
  server.state.down = true;
  await act(async () => {
    // A later review, one older than the stored one, and saves of both kinds.
    await putReviews([
      {
        ...love,
        reps: 2,
        level: 2,
        lastReviewedAt: "2026-04-01T00:00:00+00:00",
      },
      // Never rated, and another level than the stored one.
      { ...early, ...NEW_STATE, startedAt: early.startedAt, level: 2 },
    ]);
    await saveWords([{ itemKey: early.itemKey, level: 1 }], "talk");
    await saveWords([{ itemKey: "辣|là", level: 4 }], "talk");
  });
  await waitFor(() => {
    expect(result.current.words).toHaveLength(3);
  });
  const [second, first, third] = result.current.words ?? [];
  // The server keeps the level and the start of an item it has.
  expect(first).toMatchObject({
    reps: 2,
    level: 1,
    startedAt: love.startedAt,
  });
  expect(second).toMatchObject({
    reps: 1,
    level: 1,
    source: "saved_from_test",
    savedAt: early.savedAt,
  });
  expect(Date.parse(third?.savedAt ?? "")).not.toBeNaN();
});

// docs/srs.md, State per item: a copy that is behind.
test("a refused answer gives way to the server's row, without a report", async () => {
  const result = app();
  const refused = renderHook(useRefused).result;
  await waitFor(() => {
    expect(result.current.words).toHaveLength(1);
  });
  // Reviewed on another device, after this one read its rows.
  seed(me, [row("老|lǎo", { reps: 6, interval_days: 90 })]);
  const answer = schedule(NEW_STATE, "easy", new Date());
  await act(() =>
    putReviews([
      { ...answer, basedOn: null, kind: "word", itemKey: "老|lǎo", level: 1 },
    ]),
  );
  await waitFor(async () => {
    expect(await unsent()).toEqual([]);
  });
  await waitFor(() => {
    expect(result.current.words).toContainEqual(
      expect.objectContaining({ itemKey: "老|lǎo", reps: 6 }),
    );
  });
  expect(refused.current).toEqual([]);
});

// The same rules on the unsent writes, so the screen does not show what the
// server will refuse.
const T = (day: number) => `2026-05-0${String(day)}T00:00:00+00:00`;
// What the screen shows of an unsent review on top of the stored row.
const repsShown = (stored: ReviewRow, update: object) =>
  viewOf({ profile: null, rows: [stored] }, [
    { fn: "put_reviews", args: { p_items: [update] } },
  ]).items?.[0]?.reps;

test.each([
  ["another start", { started_at: T(2) }, false],
  ["no start", { started_at: null }, false],
  ["an older review", { last_reviewed_at: T(2), based_on: undefined }, false],
  ["rated from an older review", { based_on: T(2) }, false],
  ["rated as never reviewed", { based_on: null }, false],
  ["rated from the stored review", { based_on: T(3) }, true],
  ["rated from a later time than stored", { based_on: T(4) }, true],
  ["from an app that does not say", { based_on: undefined }, true],
])("an unsent review with %s is shown: %j", (_, change, shown) => {
  const stored = row("爱|ài", { started_at: T(1), last_reviewed_at: T(3) });
  const update = {
    ...stored,
    reps: 9,
    last_reviewed_at: T(5),
    based_on: T(3),
    ...change,
  };
  expect(repsShown(stored, update)).toBe(shown ? 9 : 1);
});

test("an item started and never reviewed takes its first review", () => {
  const stored = row("爱|ài", { started_at: T(1), last_reviewed_at: null });
  const update = {
    ...stored,
    reps: 9,
    last_reviewed_at: T(2),
    based_on: null,
  };
  expect(repsShown(stored, update)).toBe(9);
});

test.each([[T(1)], [null], [undefined]])(
  "the state rated is sent as it was given: %j",
  async (basedOn) => {
    const result = app();
    await waitFor(() => {
      expect(result.current.words).toHaveLength(1);
    });
    const next = schedule(NEW_STATE, "good", new Date());
    await act(() =>
      putReviews([
        { ...next, basedOn, kind: "word", itemKey: "好|hǎo", level: 1 },
      ]),
    );
    const sent = () =>
      server.calls.find((c) => c.path.endsWith("put_reviews"))?.body as
        { p_items: Record<string, unknown>[] } | undefined;
    await waitFor(() => {
      expect(sent()).toBeDefined();
    });
    const item = sent()?.p_items[0] ?? {};
    expect(item.based_on).toBe(basedOn);
    expect("based_on" in item).toBe(basedOn !== undefined);
  },
);

test("until the rows are first read, there are no items", async () => {
  act(() => {
    void stop();
  });
  me = `${me}-new`;
  server.state.down = true;
  stop = followSession(client);
  await act(() => signIn(client, me));
  const result = app();
  await act(async () => {
    await (await currentLearner()).outbox.unsent();
  });
  expect(result.current.words).toBeUndefined();
  expect(result.current.profile).toBeUndefined();
});

// What was changed on another device arrives.
test.each([
  ["the connection returns", () => dispatchEvent(new Event("online"))],
  ["the session is renewed", () => signIn(client, me)],
])("the rows are read again when %s", async (_, happen) => {
  seed(me, [row("早|zǎo")]);
  const result = await loaded();
  server.items(me).delete("word 早|zǎo");
  server.profiles.set(me, profileOf("Ana B"));
  await act(async () => {
    await happen();
  });
  await waitFor(() => {
    expect(result.current.profile?.name).toBe("Ana B");
  });
  // A row deleted on the server leaves the device.
  expect(result.current.words).toHaveLength(1);
});

test("a learner who leaves is released", async () => {
  await loaded();
  const { outbox } = await currentLearner();
  await act(() => signIn(client, `${me}-other`));
  await waitFor(() => {
    expect(outbox.closed).toBe(true);
  });
  await act(() => stop());
  const locking = vi.spyOn(navigator.locks, "request");
  dispatchEvent(new Event("online"));
  expect(locking).not.toHaveBeenCalled();
  locking.mockRestore();
});

// The same learner opened again: what the one before was still writing when it
// was closed says nothing to the screen.
test("a read that ends as its learner is closed leaves the screen alone", async () => {
  await loaded();
  const names: (string | undefined)[] = [];
  let unsubscribe = () => undefined as unknown;
  const clear = Object.getOwnPropertyDescriptor(
    IDBObjectStore.prototype,
    "clear",
  )?.value as IDBObjectStore["clear"];
  vi.spyOn(IDBObjectStore.prototype, "clear").mockImplementationOnce(function (
    this: IDBObjectStore,
  ) {
    // The read is being stored: the app closes the learner and opens them.
    void stop();
    stop = followSession(client);
    unsubscribe = subscribeView(() => {
      names.push(currentView().profile?.name);
    });
    return clear.call(this);
  });
  await act(async () => {
    await (await currentLearner()).reread();
  });
  await waitFor(() => {
    expect(names).toContain("Ana");
  });
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(names).not.toContain(undefined);
  unsubscribe();
});

test("a late answer for a learner who has left is not shown", async () => {
  const result = await loaded();
  const { outbox } = await currentLearner();
  const saved = await outbox.snapshot();
  let answer: () => void = () => undefined;
  const reading = vi.spyOn(outbox, "snapshot").mockReturnValue(
    new Promise((resolve) => {
      answer = () => {
        resolve(saved);
      };
    }),
  );
  await act(() => setLevel(2));
  expect(reading).toHaveBeenCalled();

  await anotherSignsIn(result);
  await act(async () => {
    answer();
    await Promise.resolve();
  });
  expect(result.current.profile?.name).toBe("Bea");
});

test("data wiped in another tab leaves the screen", async () => {
  const result = await loaded();
  const elsewhere = await openOutbox(me, () =>
    Promise.resolve({ outcome: "retry" }),
  );
  await act(() => elsewhere.wipe());
  await waitFor(() => {
    expect(result.current.words).toBeUndefined();
  });
  const shown: Profile | null | undefined = result.current.profile;
  expect(shown).toBeUndefined();
});

test("a write stored as the app stops does not reject", async () => {
  await loaded();
  const writing = setLevel(2);
  act(() => {
    void stop();
  });
  await expect(writing).resolves.toBeUndefined();
});

test("nothing opens after the app stops", async () => {
  act(() => {
    void stop();
  });
  stop = followSession(client);
  // Stops while the news of a sign-in is still going round.
  let stopped: Promise<void> | undefined;
  const { data } = client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN") stopped = stop();
  });
  await signIn(client, `${me}-late`);
  await vi.waitFor(() => {
    expect(stopped).toBeDefined();
  });
  await stopped;
  data.subscription.unsubscribe();
  expect(currentLearner).toThrow("nobody is signed in");
});

// A new start of the app, with the access token run out and no connection.
const reopenedOffline = async () => {
  await loaded();
  act(() => {
    void stop();
  });
  server.state.offline = true;
  expireSession(me);
  client = createSupabase();
  stop = followSession(client);
};

// docs/contracts/app.md: a session that cannot be renewed is still signed in.
test("opened offline with an expired token, the learner studies on", async () => {
  await reopenedOffline();
  const result = await loaded();
  // The client gives up renewing, and reports no session.
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 60_000 });
  try {
    await new Promise<void>((resolve) => {
      client.auth.onAuthStateChange((event, session) => {
        if (event === "INITIAL_SESSION" && !session) resolve();
      });
    });
  } finally {
    vi.useRealTimers();
  }
  expect(result.current.profile?.name).toBe("Ana");
  await changesLevel(result);
}, 30_000);

test("the session is renewed and the queue sent without a reload", async () => {
  await reopenedOffline();
  await loaded();
  await act(() => setLevel(2));
  server.state.offline = false;
  // Past the client's pause after a failed renewal.
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 120_000 });
  try {
    await waitFor(
      async () => {
        dispatchEvent(new Event("online"));
        expect(await unsent()).toEqual([]);
      },
      { timeout: 20_000, interval: 500 },
    );
  } finally {
    vi.useRealTimers();
  }
  expect(server.profiles.get(me)?.hsk_level).toBe(2);
}, 30_000);

test("a refresh token the server refuses ends the session", async () => {
  await loaded();
  act(() => {
    void stop();
  });
  server.state.revoked = true;
  expireSession(me);
  client = createSupabase();
  stop = followSession(client);
  await waitFor(() => {
    expect(currentLearner).toThrow("nobody is signed in");
  });
});

test("signing out ends the session", async () => {
  await loaded();
  await act(() => client.auth.signOut());
  expect(currentLearner).toThrow("nobody is signed in");
});

// docs/contracts/app.md, Levels.
// Level 4 has no content yet, however far a learner has unlocked.
test.each([
  [2, 0],
  [2, 1.5],
  [2, 3],
  [2, 4],
  [7, 4],
])(
  "with %i unlocked, a level that cannot be picked: %d",
  async (highest, level) => {
    server.profiles.set(me, {
      ...profileOf("Ana"),
      highest_unlocked_level: highest,
    });
    const result = app();
    await waitFor(() => {
      expect(result.current.profile?.highestUnlockedLevel).toBe(highest);
    });
    server.state.down = true;
    await expect(setLevel(level)).rejects.toThrow("cannot be picked");
    expect(await unsent()).toEqual([]);
    expect(result.current.profile?.hskLevel).toBe(1);
  },
);
