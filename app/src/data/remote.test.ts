import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakeSupabase, signIn } from "./fake-supabase";
import { openOutbox, type Write } from "./outbox";
import { readAll, sender } from "./remote";
import { createSupabase } from "./supabase";

let server: ReturnType<typeof fakeSupabase>;
let run = 0;
let alice = "";
let bob = "";
const opened: Awaited<ReturnType<typeof openOutbox>>[] = [];

beforeEach(() => {
  server = fakeSupabase();
  alice = `alice-${String(++run)}`;
  bob = `bob-${String(run)}`;
  for (const id of [alice, bob])
    server.profiles.set(id, {
      display_name: id,
      hsk_level: 1,
      highest_unlocked_level: 3,
      onboarded: true,
    });
});
afterEach(() => {
  for (const box of opened.splice(0)) box.close();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const outboxFor = async (userId: string) => {
  const client = createSupabase();
  await signIn(client, userId);
  const box = await openOutbox(userId, sender(client));
  opened.push(box);
  return { client, box };
};
const write = {
  fn: "save_items",
  args: {
    p_kind: "word",
    p_source: "saved_from_talk",
    p_items: [{ item_key: "辣|là", level: 4 }],
  },
};
// Every request to the database, as the user whose token it carried.
const senders = () => new Set(server.calls.map((call) => call.as));

// Alice's write, queued while the database cannot be reached; it can be again
// by the time this returns.
const queued = async (sent: Write = write) => {
  server.state.down = true;
  const { client, box } = await outboxFor(alice);
  await box.add(sent);
  await box.flush();
  server.state.down = false;
  return { client, box };
};
// Flushing sends nothing, and the write stays for its own user.
const expectWaiting = async (box: Awaited<ReturnType<typeof openOutbox>>) => {
  server.calls.length = 0;
  await box.flush();
  expect(server.calls).toEqual([]);
  expect(await box.unsent()).toHaveLength(1);
};
const expectStoredForAlice = () => {
  expect(senders()).toEqual(new Set([alice]));
  expect(server.items(alice).size).toBe(1);
  expect(server.items(bob).size).toBe(0);
};

// docs/contracts/app.md, Offline: a write belongs to the user who made it.
test("a write waits when someone else has signed in", async () => {
  const { client, box } = await queued();
  await signIn(client, bob);
  await expectWaiting(box);

  // Alice comes back.
  await signIn(client, alice);
  await box.flush();
  expectStoredForAlice();
  expect(await box.unsent()).toEqual([]);
});

test("a write waits when another tab has signed someone else in", async () => {
  const { box } = await queued();
  // A second tab: its own client over the same stored session.
  await signIn(createSupabase(), bob);
  await expectWaiting(box);
});

const levelWrite = { fn: "set_level", args: { p_level: 2 } };

// The write, and the read of what it stored: an item row or the profile.
test.each([write, levelWrite])(
  "a change of session while sending cannot change the sender ($fn)",
  async (sent) => {
    const { client, box } = await queued(sent);
    server.calls.length = 0;

    // Bob signs in after the session was checked and before the request leaves.
    const read = client.auth.getSession.bind(client.auth);
    let switched = false;
    vi.spyOn(client.auth, "getSession").mockImplementation(async () => {
      const found = await read();
      if (!switched) {
        switched = true;
        await signIn(client, bob);
      }
      return found;
    });
    await box.flush();

    expect(server.calls).toHaveLength(2);
    expect(senders()).toEqual(new Set([alice]));
  },
);

// docs/contracts/app.md, Offline: read by the real postgrest-js.
test("a login portal's page is not an answer: the write waits", async () => {
  const { box } = await queued();
  server.state.portal = true;
  await box.flush();
  expect(await box.unsent()).toHaveLength(1);
  expect(await box.refused()).toEqual([]);

  server.state.portal = false;
  await box.flush();
  expect(await box.unsent()).toEqual([]);
});

test("a function that returns nothing counts as sent", async () => {
  const { box } = await queued(levelWrite);
  await box.flush();
  expect(await box.unsent()).toEqual([]);
  expect(server.profiles.get(alice)?.hsk_level).toBe(2);
});

test("a send that is given up stops its request", async () => {
  const client = createSupabase();
  await signIn(client, alice);
  const giveUp = new AbortController();
  giveUp.abort();
  const answer = await sender(client)(write, {
    userId: alice,
    signal: giveUp.signal,
  });
  expect(answer).toEqual({ outcome: "retry" });
  expect(server.calls).toEqual([]);
});

test("nothing is sent when nobody is signed in", async () => {
  const { client, box } = await queued();
  await client.auth.signOut();
  localStorage.clear();
  await expectWaiting(box);
});

// docs/contracts/app.md, Offline: what a proxy or a wrong address answers.
// postgrest-js reads the first two as successes.
test.each([
  [write, 404, ""],
  [write, 404, "[]"],
  [write, 200, ""],
  [write, 200, "[]"],
  [write, 201, ""],
  [write, 201, "1"],
  [write, 204, ""],
  [levelWrite, 404, ""],
  [levelWrite, 200, ""],
])("$1 $2 is not the answer to $0.fn", async (sent, status, body) => {
  const { box } = await queued(sent);
  const answered = vi.fn(() =>
    Promise.resolve(new Response(status === 204 ? null : body, { status })),
  );
  const real = fetch;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) =>
    new Request(input, init).url.includes("/rest/v1/rpc/")
      ? answered()
      : real(input, init),
  );
  await box.flush();
  expect(answered).toHaveBeenCalled();
  expect(await box.unsent()).toHaveLength(1);
  expect(await box.refused()).toEqual([]);
});

// A read answered like that must not empty the rows kept on the device.
test.each([
  [404, ""],
  [404, "[]"],
  [200, ""],
])("a %i %j to a read is not an empty list", async (status, body) => {
  const client = createSupabase();
  await signIn(client, alice);
  vi.stubGlobal("fetch", () => Promise.resolve(new Response(body, { status })));
  await expect(
    readAll(client, alice, new AbortController().signal),
  ).rejects.toThrow();
});

// Read as no profile, it would send the learner back to onboarding.
test("an empty 200 is not a missing profile", async () => {
  const client = createSupabase();
  await signIn(client, alice);
  const real = fetch;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) =>
    new Request(input, init).url.includes("/profiles")
      ? Promise.resolve(new Response("", { status: 200 }))
      : real(input, init),
  );
  await expect(
    readAll(client, alice, new AbortController().signal),
  ).rejects.toThrow();
});

// Such an answer is not about the write, so the writes behind it are not tried.
test.each([0, 401, 429, 502, 503, 504])(
  "a %i ends the round, and one the server cannot take does not",
  async (status) => {
    const { box } = await queued(levelWrite);
    server.state.down = true;
    await box.add({ fn: "clear_retest", args: { p_item_id: "hsk1-a" } });
    await box.flush();
    const asked: string[] = [];
    const answerWith = (code: number) => {
      vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) => {
        asked.push(new URL(new Request(input, init).url).pathname);
        return code
          ? Promise.resolve(new Response("", { status: code }))
          : Promise.reject(new TypeError("Failed to fetch"));
      });
    };
    const real = fetch;
    answerWith(status);
    await box.flush();
    expect(asked).toHaveLength(1);

    vi.stubGlobal("fetch", real);
    answerWith(500);
    asked.length = 0;
    await box.flush();
    expect(asked).toHaveLength(2);
    expect(await box.unsent()).toHaveLength(2);
  },
);

// Or the outbox would go on to the next write, with no session for it either.
test("a write with no session to send it says nothing came back", async () => {
  const client = createSupabase();
  const { signal } = new AbortController();
  expect(await sender(client)(write, { userId: alice, signal })).toEqual({
    outcome: "retry",
    unanswered: true,
  });
  expect(server.calls).toEqual([]);
});
