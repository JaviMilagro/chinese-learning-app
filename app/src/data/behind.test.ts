// docs/srs.md, State per item: two devices of one learner, one server. A copy
// that is behind does not overwrite newer progress, and nor does what was
// rated on top of an answer of its own that the server did not take. The
// outbox and the requests are the real ones; the database is the stand-in.

import { expect, test, vi } from "vitest";
import {
  NEW_STATE,
  pullForward,
  schedule,
  type Rating,
  type SrsState,
} from "../lib/srs";
import { fakeSupabase, signIn } from "./fake-supabase";
import { openOutbox, type Send } from "./outbox";
import { readAll, sender } from "./remote";
import { toUpdateRow, viewOf, type ReviewItem, type UpdateRow } from "./rows";
import { createSupabase } from "./supabase";

const at = (time: string) => Date.parse(time);
const WORDS = ["爱|ài", "好|hǎo"];
let users = 0;
// One client: each more would hear every session of the others.
let shared: ReturnType<typeof createSupabase> | undefined;

type Server = ReturnType<typeof fakeSupabase>;

// What makes two states the same to study from. The time of the review is not
// part of it: two devices can reach one schedule from one state.
const scheduleOf = (row: Partial<UpdateRow>) =>
  JSON.stringify([
    row.reps,
    row.interval_days,
    row.ease,
    row.lapses,
    row.last_rating,
    at(row.started_at ?? ""),
  ]);

// A row without its right days: they are answers, merged from every write
// (docs/srs.md, Right days), and no state to be overwritten.
const progressOf = (row: Partial<UpdateRow> = {}) =>
  JSON.stringify({ ...row, right_dates: undefined, missed_date: undefined });

// A learner, their devices, and every change their rows went through.
async function learner(server: Server) {
  const me = `behind-${String(++users)}`;
  server.profiles.set(me, {
    display_name: "Ana",
    hsk_level: 2,
    highest_unlocked_level: 3,
    onboarded: true,
  });
  const client = (shared ??= createSupabase());
  await signIn(client, me);
  const real = sender(client);
  const outboxes: Awaited<ReturnType<typeof openOutbox>>[] = [];
  // The schedules the devices have computed, by word and review time.
  const computed = new Map<string, string>();
  const stateOf = (word: string, time: string) => `${word} ${String(at(time))}`;
  // Writes that were stored over a state they were not rated from.
  const overwrites: object[] = [];
  // Writes the database has stored, and those of them a device then took for
  // refused.
  const storedOnce = new Set<string>();
  const misread: object[] = [];
  const row = (word: string) => server.items(me).get(`word ${word}`);

  // A second tab of a device shares its storage: give it the same name.
  // `fast`: how far the device's clock is ahead of the server's.
  async function device(name = `${me}-${String(outboxes.length)}`, fast = 0) {
    const link = { offline: false, loseAnswers: 0 };
    const send: Send = async (write, { signal }) => {
      if (link.offline) return { outcome: "retry" };
      const items = write.args.p_items as UpdateRow[];
      const before = items.map((i) => ({ ...row(i.item_key) }));
      const answer = await real(write, { userId: me, signal });
      items.forEach((item, i) => {
        const was = before[i]?.last_reviewed_at;
        const changed =
          progressOf(before[i]) !== progressOf(row(item.item_key));
        const basis = item.based_on
          ? computed.get(stateOf(item.item_key, item.based_on))
          : undefined;
        if (
          changed &&
          was &&
          at(item.based_on ?? "") !== at(was) &&
          basis !== scheduleOf(before[i] ?? {})
        )
          overwrites.push({ was, item });
        const after = row(item.item_key);
        const sent = JSON.stringify(item);
        if (
          after &&
          scheduleOf(after) === scheduleOf(item) &&
          at(after.due_at ?? "") === at(item.due_at ?? "")
        )
          storedOnce.add(sent);
        if (
          answer.outcome === "sent" &&
          answer.lost?.some((state) =>
            state.startsWith(`word ${item.item_key} `),
          ) &&
          storedOnce.has(sent)
        )
          misread.push({ item, after });
      });
      // Stored, but the device never hears of it.
      if (link.loseAnswers-- > 0) return { outcome: "retry" };
      return answer;
    };
    const outbox = await openOutbox(name, send);
    const read = () => outbox.replace((signal) => readAll(client, me, signal));
    await read();

    // What a screen of this device shows for a word.
    const state = async (word: string): Promise<SrsState> => {
      const { unsent, ...saved } = await outbox.snapshot();
      const { items } = viewOf(saved as Parameters<typeof viewOf>[0], unsent);
      return items?.find((i: ReviewItem) => i.itemKey === word) ?? NEW_STATE;
    };
    const put = async (word: string, from: SrsState, next: SrsState) => {
      // As a screen writes it: lib/srs says what it was computed from.
      if (next === from) return;
      const update = {
        ...next,
        kind: "word" as const,
        itemKey: word,
        level: 1,
      };
      const sent = toUpdateRow(update);
      if (next.lastReviewedAt)
        computed.set(stateOf(word, next.lastReviewedAt), scheduleOf(sent));
      await outbox.add({ fn: "put_reviews", args: { p_items: [sent] } });
      await outbox.flush();
    };
    const added = {
      name,
      link,
      outbox,
      state,
      put,
      async review(word: string, rating: Rating, from?: SrsState) {
        const old = from ?? (await state(word));
        const next = schedule(old, rating, new Date(Date.now() + fast));
        await put(word, old, next);
        return next;
      },
      async sync() {
        link.offline = false;
        do await outbox.flush();
        while ((await outbox.unsent()).length > 0);
        await read();
      },
    };
    outboxes.push(outbox);
    return added;
  }

  return {
    row,
    overwrites,
    misread,
    device,
    close: () => {
      for (const each of outboxes) each.close();
    },
  };
}

// The clock moves, and the session with it: a token lasts an hour.
const moveTo = async (time: number) => {
  vi.setSystemTime(time);
  if (shared) await signIn(shared, `behind-${String(users)}`);
};
const day = (n: number, minute = 0) => moveTo(Date.UTC(2026, 1, n, 10, minute));

// Device A, offline since the first day, rates a word on the third that device B
// has rated on the second.
async function refusedAnswer() {
  vi.useFakeTimers({ toFake: ["Date"] });
  const server = fakeSupabase();
  const found = await learner(server);
  await day(1);
  const a = await found.device();
  await a.review("爱|ài", "good");
  const b = await found.device();
  a.link.offline = true;
  await day(2);
  await b.review("爱|ài", "easy");
  const kept = { ...found.row("爱|ài") };
  await day(3);
  const stale = await a.review("爱|ài", "good");
  return { ...found, a, kept, stale };
}

test.each(["again", "good"] as const)(
  "nothing rated on top of a refused answer is stored: a second %s",
  async (second) => {
    const { row, overwrites, a, kept, stale, close } = await refusedAnswer();
    await day(3, 5);
    await a.review("爱|ài", second);
    await a.sync();
    // An Again is still a miss of that day, whatever became of its schedule
    // (docs/srs.md, Right days).
    const after = {
      ...kept,
      missed_date: second === "again" ? "2026-02-03" : null,
    };
    expect(row("爱|ài")).toEqual(after);
    // Nor from a screen that still holds the refused state, once it is known.
    await day(3, 10);
    await a.review("爱|ài", "hard", stale);
    await a.sync();
    expect(row("爱|ài")).toEqual(after);
    expect(overwrites).toEqual([]);
    // What the screen shows now is the server's, and rating it is stored.
    await day(4);
    await a.review("爱|ài", "good");
    await a.sync();
    expect(row("爱|ài")?.reps).toBe((kept.reps ?? 0) + 1);
    close();
    vi.useRealTimers();
  },
);

// A learner with one device, offline from the first day.
async function offlineDevice() {
  vi.useFakeTimers({ toFake: ["Date"] });
  const server = fakeSupabase();
  const found = await learner(server);
  await day(1);
  const a = await found.device();
  a.link.offline = true;
  return { ...found, a };
}

test("a write stored whose answer was lost keeps what follows it", async () => {
  const { row, a, close } = await offlineDevice();
  await a.review("爱|ài", "good");
  await day(2);
  await a.review("爱|ài", "good");
  a.link.loseAnswers = 1;
  await a.sync();
  expect(row("爱|ài")?.reps).toBe(2);
  close();
  vi.useRealTimers();
});

// The app closed and opened again, or another tab of it.
test("what the server did not take is remembered on the device", async () => {
  const { row, device, a, kept, stale, close } = await refusedAnswer();
  await a.sync();
  a.outbox.close();
  const again = await device(a.name);
  await day(4);
  await again.review("爱|ài", "good", stale);
  await again.sync();
  expect(row("爱|ài")).toEqual(kept);
  close();
  vi.useRealTimers();
});

// The server caps the time, so what it stored is not what was sent.
test("a clock ahead does not make a stored write look refused", async () => {
  const { row, a, close } = await offlineDevice();
  await day(20);
  await a.review("爱|ài", "good");
  await a.review("爱|ài", "good");
  await day(5);
  await a.sync();
  expect(row("爱|ài")?.reps).toBe(2);
  expect(row("爱|ài")?.last_reviewed_at).toBe("2026-02-05T10:00:00+00:00");
  close();
  vi.useRealTimers();
});

// A repeatable random number.
const random = (seed: number) => () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};

// The server holds the capped time, and another device's quiz moves the due date
// before the first write is sent again.
test("a stored write sent again is not taken for refused", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const server = fakeSupabase();
  const { row, device, close } = await learner(server);
  await day(1);
  const a = await device(undefined, 10_000);
  const b = await device();
  a.link.loseAnswers = 1;
  await a.review("爱|ài", "good");
  await b.sync();
  const state = await b.state("爱|ài");
  await b.put("爱|ài", state, pullForward(state, new Date()));
  await a.review("爱|ài", "good");
  await a.sync();
  expect(row("爱|ài")?.reps).toBe(2);
  close();
  vi.useRealTimers();
});

// docs/vocabulary.md, Word quiz. With the state it was computed from, or as a
// caller that drops it: it keeps the review time of a state not taken.
test.each(["as lib/srs gives it", "without basedOn"])(
  "a quiz's pull-forward of a refused state is not stored, %s",
  async (how) => {
    const { row, a, kept, stale, close } = await refusedAnswer();
    await a.sync();
    const pulled = pullForward(stale, new Date());
    if (how === "without basedOn") delete pulled.basedOn;
    await day(3, 10);
    await a.put("爱|ài", stale, pulled);
    await a.sync();
    expect(row("爱|ài")).toEqual(kept);
    close();
    vi.useRealTimers();
  },
);

// The second device's clock: right, or ahead by so much. A clock ahead can put
// two devices' reviews in the wrong order (docs/srs.md), so only with the right
// one is every overwrite a fault.
test.each([
  ["right", 0],
  ["10 s fast", 10_000],
  // Not a whole number of the steps below, or two different moments would
  // carry one time to the millisecond.
  ["2 days fast", 2 * 86_400_000 + 1_234],
])(
  "random sequences of two devices lose no rating, one clock %s",
  async (_, fast) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const server = fakeSupabase();
    const seeds = Number(process.env.SEQUENCES ?? 60);
    for (let seed = 1; seed <= seeds; seed++) {
      const next = random(seed);
      const pick = <T>(of: readonly T[]) =>
        of[Math.floor(next() * of.length)] as T;
      const { row, device, overwrites, misread, close } = await learner(server);
      let clock = Date.UTC(2026, 1, 1);
      vi.setSystemTime(clock);
      const devices = [await device(), await device(undefined, fast)];
      // A state a screen still holds from earlier.
      const held = new Map<string, SrsState>();
      const log: string[] = [];
      for (let step = 0; step < 25; step++) {
        // Minutes or days, and never the same moment twice.
        clock += next() < 0.5 ? 60_000 : 86_400_000 * pick([1, 3, 40]);
        await moveTo(clock);
        const i = pick([0, 1]);
        const own = devices[i] ?? (await device());
        const word = pick(WORDS);
        const what = pick([
          "review",
          "review",
          "quiz",
          "forward",
          "held",
          "offline",
          "sync",
          "lose",
        ] as const);
        log.push(`${String(step)} ${String(i)} ${what} ${word}`);
        const said = `seed ${String(seed)}\n${log.join("\n")}`;
        const rating = pick(["again", "hard", "good", "easy"] as const);
        const from = await own.state(word);
        if (what === "offline") own.link.offline = true;
        if (what === "lose") own.link.loseAnswers = 1;
        if (what === "sync") await own.sync();
        if (what === "quiz") await own.review(word, "again");
        if (what === "forward")
          await own.put(word, from, pullForward(from, new Date()));
        if (what === "held") {
          const old = held.get(`${String(i)} ${word}`);
          if (old?.startedAt) await own.review(word, rating, old);
        }
        if (what === "review") {
          // Up to date and connected: this one must be stored.
          const fresh = !own.link.offline && next() < 0.5;
          if (fresh) await own.sync();
          const made = await own.review(word, rating);
          held.set(`${String(i)} ${word}`, made);
          if (fresh) {
            await own.sync();
            if (!fast)
              expect(at(row(word)?.last_reviewed_at ?? ""), said).toBe(
                at(made.lastReviewedAt ?? ""),
              );
            expect(row(word)?.reps, said).toBe(made.reps);
          }
        }
        if (!fast) expect(overwrites, said).toEqual([]);
        expect(misread, said).toEqual([]);
      }
      // Twice: the first device reads again what the second sent.
      for (const each of [...devices, ...devices]) await each.sync();
      if (!fast) expect(overwrites, `seed ${String(seed)}`).toEqual([]);
      expect(misread, `seed ${String(seed)}`).toEqual([]);
      // Both devices end up with the server's rows.
      for (const word of WORDS) {
        const stored = row(word);
        for (const each of devices)
          expect((await each.state(word)).lastReviewedAt).toBe(
            stored?.last_reviewed_at ?? null,
          );
      }
      close();
    }
    vi.useRealTimers();
  },
  120_000,
);
