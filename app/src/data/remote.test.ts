import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakeSupabase, signIn } from "./fake-supabase";
import { openOutbox } from "./outbox";
import { sender } from "./remote";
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

// docs/contracts/app.md, Offline: a write belongs to the user who made it.
test("a write waits when someone else has signed in", async () => {
  server.state.down = true;
  const { client, box } = await outboxFor(alice);
  await box.add(write);
  await box.flush();

  server.state.down = false;
  await signIn(client, bob);
  await box.flush();
  expect(server.calls).toEqual([]);
  expect(await box.unsent()).toHaveLength(1);

  // Alice comes back.
  await signIn(client, alice);
  await box.flush();
  expect(senders()).toEqual(new Set([alice]));
  expect(server.items(alice).size).toBe(1);
  expect(server.items(bob).size).toBe(0);
  expect(await box.unsent()).toEqual([]);
});

test("a write waits when another tab has signed someone else in", async () => {
  server.state.down = true;
  const { box } = await outboxFor(alice);
  await box.add(write);
  await box.flush();

  // A second tab: its own client over the same stored session.
  server.state.down = false;
  await signIn(createSupabase(), bob);
  await box.flush();
  expect(server.calls).toEqual([]);
  expect(await box.unsent()).toHaveLength(1);
});

test("a change of session while sending cannot change the sender", async () => {
  server.state.down = true;
  const { client, box } = await outboxFor(alice);
  await box.add(write);
  await box.flush();
  server.state.down = false;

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

  expect(server.calls.length).toBeGreaterThan(0);
  expect(senders()).toEqual(new Set([alice]));
  expect(server.items(alice).size).toBe(1);
  expect(server.items(bob).size).toBe(0);
});

test("nothing is sent when nobody is signed in", async () => {
  server.state.down = true;
  const { client, box } = await outboxFor(alice);
  await box.add(write);
  await box.flush();
  server.state.down = false;
  localStorage.clear();
  await client.auth.signOut();
  server.calls.length = 0;
  await box.flush();
  expect(server.calls).toEqual([]);
  expect(await box.unsent()).toHaveLength(1);
});
