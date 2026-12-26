// The signed-in learner: their outbox, their saved rows and what a screen shows.

import { deleteOutbox, openOutbox } from "./outbox";
import { readAll, sender } from "./remote";
import { EMPTY_VIEW, viewOf, type ProfileRow, type View } from "./rows";
import { SESSION_KEY, storedUserId, type Client } from "./supabase";

type Snapshot = Parameters<typeof viewOf>[0] & {
  unsent: Parameters<typeof viewOf>[1];
};

let client: Client | null = null;
let userId: string | null = null;
let learner: ReturnType<typeof start> | null = null;
let view = EMPTY_VIEW;
const listeners = new Set<() => void>();

// Whose data is still to be removed from the device. It is written down first,
// so that a sign-out cut short by closing the app is finished at the next start.
const WIPE_KEY = "chinese-learning-app.wipe";
const toWipe = () =>
  JSON.parse(localStorage.getItem(WIPE_KEY) ?? "[]") as string[];

// Each learner's on its own: one that cannot finish holds up nobody else.
async function wipe(id: string) {
  await deleteOutbox(id);
  const left = toWipe().filter((other) => other !== id);
  localStorage.setItem(WIPE_KEY, JSON.stringify(left));
}

function show(next: View) {
  view = next;
  for (const listener of listeners) listener();
}

async function start(client: Client, id: string) {
  // Before this learner's data is opened again.
  if (toWipe().includes(id)) await wipe(id);
  const outbox = await openOutbox(id, sender(client));
  const reload = async () => {
    const { unsent, ...saved } = (await outbox.snapshot()) as Snapshot;
    const refused = await outbox.refused();
    if (userId === id) show({ ...viewOf(saved, unsent), refused });
  };
  // Closing the outbox makes a reload that is under way fail; nothing is lost.
  const quietly = (work: Promise<void>) => void work.catch(() => undefined);
  const reread = () => outbox.replace((signal) => readAll(client, id, signal));
  const refresh = () => {
    quietly(reread());
    void outbox.flush();
  };
  outbox.subscribe(() => {
    // Another tab wiped this user's data.
    if (!outbox.closed) quietly(reload());
    else if (userId === id) show(EMPTY_VIEW);
  });
  // Aborting releases the listener, however late the close comes.
  const listening = new AbortController();
  addEventListener("online", refresh, { signal: listening.signal });
  await reload();
  refresh();
  return {
    outbox,
    reread,
    // What the server answered a write with that is not queued: shown before
    // this resolves. What else it changed is read later, however that goes.
    async keep(profile: ProfileRow) {
      try {
        await outbox.keep(profile);
        await reload();
      } catch (error) {
        // Closed meanwhile, by a change of user: the server has the write.
        if (!outbox.closed) throw error;
      }
      quietly(reread());
    },
    refresh,
    close() {
      listening.abort();
      outbox.close();
    },
  };
}

// Closes the learner there was and opens the one there is now.
function follow(next: string | null) {
  if (next === userId) {
    // A renewed token or a tab coming back: a good moment to catch up.
    void learner?.then((l) => {
      l.refresh();
    });
    return;
  }
  void learner?.then((l) => {
    l.close();
  });
  userId = next;
  learner = next === null ? null : start(currentClient(), next);
  show(EMPTY_VIEW);
}

// Opens and closes the learner as people sign in and out, also in another tab.
export function followSession(followed: Client): () => void {
  client = followed;
  // One that fails stays written down, for the next start.
  for (const id of toWipe()) void wipe(id).catch(() => undefined);
  // What is kept on the device says who is signed in. No session from the
  // library is not always signed out: one that could not be renewed, offline
  // perhaps, is still kept, so the learner carries on and their writes wait for
  // a token. Signing out removes it.
  const look = () => {
    follow(storedUserId());
  };
  // At once, so that the app opens offline without waiting for the session.
  look();
  // The callback must not await Supabase, which would deadlock.
  const { data } = followed.auth.onAuthStateChange(look);
  // Another tab signed out, or in.
  const listening = new AbortController();
  addEventListener(
    "storage",
    (event) => {
      if (event.key === null || event.key === SESSION_KEY) look();
    },
    { signal: listening.signal },
  );
  return () => {
    data.subscription.unsubscribe();
    listening.abort();
    follow(null);
  };
}

// Ends the session on this device and removes what it kept, waiting for nothing
// but the device itself.
export async function forgetLearner(): Promise<void> {
  const id = userId;
  if (id === null) return;
  localStorage.setItem(WIPE_KEY, JSON.stringify([...toWipe(), id]));
  localStorage.removeItem(SESSION_KEY);
  follow(null);
  // The learner is signed out either way: a wipe that fails is tried again.
  await wipe(id).catch(() => undefined);
}

// The client of the session being followed: there is one for the whole app.
export function currentClient() {
  if (!client) throw new Error("no session is followed");
  return client;
}

// The learner signed in at the moment of the call, so a write made on their
// screen is theirs even if the session changes before it is stored.
export function currentLearner() {
  if (!learner) throw new Error("nobody is signed in");
  return learner;
}

export const currentView = () => view;
export const currentUserId = () => userId;

export function subscribeView(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
