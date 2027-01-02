// The signed-in learner: their outbox, their saved rows and what a screen shows.

import { deleteOutbox, openOutbox, type Write } from "./outbox";
import { promote } from "../lib/srs";
import { readAll, readSubmissions, sender } from "./remote";
import type { ResultRow } from "./results";
import {
  EMPTY_VIEW,
  toUpdateRow,
  viewOf,
  type ProfileRow,
  type View,
} from "./rows";
import { SESSION_KEY, storedUserId, tokenFor, type Client } from "./supabase";

type Snapshot = Parameters<typeof viewOf>[0] & {
  unsent: Parameters<typeof viewOf>[1];
  exam?: string;
  talkHelp?: string;
  talkPinyin?: string;
  games?: object;
  heard?: object;
  words?: object;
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

// Whose account was asked to be deleted, and when, with no word of it since. A
// session of theirs that is then refused has most likely lost its account, so
// the device's copy goes.
const ASKED_KEY = "chinese-learning-app.deletion-asked";
// A read begun sooner than this after asking may run before the server deletes.
export const SEEN_AFTER_MS = 60_000;
const asked = () =>
  JSON.parse(localStorage.getItem(ASKED_KEY) ?? "{}") as Partial<
    Record<string, number>
  >;
function note(id: string, at: number | null) {
  const others = Object.entries(asked()).filter(([other]) => other !== id);
  const all = Object.fromEntries(at === null ? others : [...others, [id, at]]);
  if (Object.keys(all).length === 0) localStorage.removeItem(ASKED_KEY);
  else localStorage.setItem(ASKED_KEY, JSON.stringify(all));
}

// What became of an account, for the sign-in screen to say once. It is this
// tab's alone, and holds nothing of the learner's.
export type Farewell = "deleted" | "unconfirmed";
const FAREWELL_KEY = "chinese-learning-app.farewell";
const hearing = new Set<() => void>();
export function sayFarewell(farewell: Farewell | null) {
  if (farewell) sessionStorage.setItem(FAREWELL_KEY, farewell);
  else sessionStorage.removeItem(FAREWELL_KEY);
  for (const listener of hearing) listener();
}
export const currentFarewell = () =>
  sessionStorage.getItem(FAREWELL_KEY) as Farewell | null;
export function subscribeFarewell(listener: () => void): () => void {
  hearing.add(listener);
  return () => hearing.delete(listener);
}

// What is wrong with the device's storage, for the app to say: what could not be
// saved, until the learner has seen it, or why the app can keep nothing at all.
// "change" is one that should have reached the server; the others are kept on
// the device alone.
type Unkept = "change" | "mock" | "setting";
let unsaved: Unkept | null = null;
let noStorage: "blocked" | "full" | null = null;
export const currentUnsaved = () => unsaved;
export const currentNoStorage = () => noStorage;

function show(next: View) {
  view = next;
  for (const listener of listeners) listener();
}

const SENTENCES_LIMIT_MS = 10_000;

// Only the server's own word for it: a session refused, or an error of any
// other kind, may pass, and the learner's work would be gone for good.
async function accountGone(client: Client, id: string) {
  const token = await tokenFor(client, id);
  if (!token) return false;
  const { error } = await client.auth.getUser(token);
  return error?.code === "user_not_found";
}

async function start(client: Client, id: string) {
  // Before this learner's data is opened again.
  if (toWipe().includes(id)) await wipe(id);
  const outbox = await openOutbox(id, sender(client));
  // The reads of the mock, counted as they are asked for, and the newest shown:
  // a read of everything may end after a later read of the mock alone.
  let examAsked = 0;
  let examShown = 0;
  const reload = async () => {
    const asked = ++examAsked;
    const { unsent, ...saved } = (await outbox.snapshot()) as Snapshot;
    const refused = await outbox.refused();
    if (userId === id) {
      const newer = asked > examShown;
      if (newer) examShown = asked;
      show({
        ...viewOf(saved, unsent),
        refused,
        exam: newer ? (saved.exam ?? null) : view.exam,
        talkHelp: saved.talkHelp ?? null,
        talkPinyin: saved.talkPinyin ?? null,
        games: saved.games ?? null,
        heard: saved.heard ?? null,
        words: saved.words ?? null,
      });
      master();
    }
  };
  // docs/srs.md, Right days: a word with three of them and a short interval, as
  // two devices can leave it, is mastered by the app that reads it. Each such
  // state is tried once, so that a refusal is not sent for ever.
  const tried = new Set<string>();
  const master = () => {
    if (!view.profile?.onboarded) return;
    const now = new Date();
    const updates = (view.items ?? []).flatMap((item) => {
      if (item.kind !== "word") return [];
      const next = promote(item, now);
      const state = `${item.itemKey} ${String(item.lastReviewedAt)} ${String(item.rightDates)}`;
      if (!next || tried.has(state)) return [];
      tried.add(state);
      const { kind, itemKey, level } = item;
      return [toUpdateRow({ ...next, kind, itemKey, level })];
    });
    if (updates.length)
      void add({ fn: "put_reviews", args: { p_items: updates } });
  };
  const showExam = async () => {
    const asked = ++examAsked;
    const exam = await outbox.exam();
    if (userId !== id || asked < examShown) return;
    examShown = asked;
    show({ ...view, exam: exam ?? null });
  };
  // After a write that is stored.
  const shown = () =>
    reload().catch((error: unknown) => {
      // Closed meanwhile, by a change of user: it is stored.
      if (!outbox.closed) throw error;
    });
  // Says so when something could not be saved, on whichever screen it was done.
  // A change that is lost is not put aside for a lesser one.
  const tell = (what: Unkept | null) => {
    if (userId !== id || outbox.closed || unsaved === "change") return;
    unsaved = what;
    show(view);
  };
  const saving = (work: Promise<void>, what: Unkept) => {
    const told = work.catch((error: unknown) => {
      tell(what);
      throw error;
    });
    // Most screens do not wait for it: the app has said it.
    told.catch(() => undefined);
    return told;
  };
  // Kept on the device, or sent at once where the device cannot keep it.
  const addOrSend = async (write: Write) => {
    if (!(await outbox.addOrSend(write))) await shown();
  };
  const add = (write: Write) => saving(addOrSend(write), "change");
  // A mock under way is stored at every answer: it is said once.
  let examLost = false;
  const keptExam = async (write: () => Promise<void>, answers: boolean) => {
    try {
      await write();
    } catch (error) {
      // One that will not go is no change the learner loses.
      if (answers && !examLost) tell("mock");
      examLost = answers;
      throw error;
    }
    examLost = false;
    if (unsaved === "mock") tell(null);
    await showExam().catch((error: unknown) => {
      if (!outbox.closed) throw error;
    });
  };
  // Closing the outbox makes a reload that is under way fail; nothing is lost.
  const quietly = (work: Promise<void>) => void work.catch(() => undefined);
  const reread = () =>
    outbox.replace(async (signal) => {
      const at = asked()[id];
      const late = at !== undefined && Date.now() - at >= SEEN_AFTER_MS;
      const saved = await readAll(client, id, signal);
      // Deleted on another device, this one's copy goes.
      if (saved.profile === null && (await accountGone(client, id))) {
        sayFarewell("deleted");
        await wipeLearner(id);
      }
      // The account is still there.
      if (late && saved.profile) note(id, null);
      return saved;
    });
  const refresh = () => {
    quietly(reread());
    void outbox.flush();
  };
  // Aborting releases the listener, however late the close comes. It also says
  // that the app closed this learner.
  const listening = new AbortController();
  outbox.subscribe((mockOnly) => {
    if (!outbox.closed) quietly(mockOnly ? showExam() : reload());
    // Another tab wiped this user's data. One the app closed can still end a
    // write, and the same user may have been opened again: it says nothing.
    else if (userId === id && !listening.signal.aborted) show(EMPTY_VIEW);
  });
  addEventListener("online", refresh, { signal: listening.signal });
  try {
    await reload();
  } catch (error) {
    // Closed or wiped while it was still opening.
    if (!outbox.closed) throw error;
  }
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
    add,
    // Shown before this resolves, so that the next answer is worked out from it.
    async record(write: Write) {
      await add(write);
      await shown();
    },
    // For the mock handed in, whose screen says it for itself where it fails.
    // Shown before this resolves, so that the next screen reads it.
    async addShown(write: Write) {
      await addOrSend(write);
      await shown();
    },
    // A marked mock, shown with its marks before this resolves. Marks that
    // cannot be read now come with a later read.
    async keepMock(row: ResultRow) {
      const read = async () => {
        const token = await tokenFor(client, id);
        if (!token) return undefined;
        const signal = AbortSignal.timeout(SENTENCES_LIMIT_MS);
        return readSubmissions(
          { client, userId: id, token, signal },
          row.id,
        ).catch(() => undefined);
      };
      try {
        await outbox.keepMock(row, await read());
        await reload();
      } catch (error) {
        // Closed meanwhile, by a change of user: the server has the marks.
        if (!outbox.closed) throw error;
      }
      quietly(reread());
    },
    // Shown before this resolves, so that the next screen reads it.
    setExam: (exam: string | null) =>
      keptExam(() => outbox.setExam(exam), exam !== null),
    // The same, worked out from what the device holds at that moment.
    // `answers`: a failure loses the learner's answers, as a drop's does not.
    changeExam: (
      change: (kept?: string) => string | null | undefined,
      answers: boolean,
    ) => keptExam(() => outbox.changeExam(change), answers),
    async setTalkHelp(help: string) {
      await saving(outbox.setTalkHelp(help), "setting");
      await shown();
    },
    async setTalkPinyin(pinyin: "on" | "off") {
      await saving(outbox.setTalkPinyin(pinyin), "setting");
      await shown();
    },
    async changeGames(change: (kept: unknown) => object) {
      await saving(outbox.changeOwn("games", change), "setting");
      await shown();
    },
    async changeWords(change: (kept: unknown) => object) {
      await saving(outbox.changeOwn("words", change), "setting");
      await shown();
    },
    async changeHeard(change: (kept: unknown) => object) {
      await saving(outbox.changeOwn("heard", change), "setting");
      await shown();
    },
    openTalks: outbox.openTalks,
    setTalk: outbox.setTalk,
    close() {
      listening.abort();
      outbox.close();
    },
  };
}

// Settled once every learner there was has finished opening.
let opened: Promise<unknown> = Promise.resolve();

// Closes the learner there was and opens the one there is now.
function follow(next: string | null) {
  if (next === userId) {
    // A renewed token or a tab coming back: a good moment to catch up.
    void learner?.then(
      (l) => {
        l.refresh();
      },
      () => undefined,
    );
    return;
  }
  void learner?.then(
    (l) => {
      l.close();
    },
    () => undefined,
  );
  opened = Promise.allSettled([opened, learner]);
  // Whoever signs in is not told what became of somebody else's account.
  if (next !== null) sayFarewell(null);
  userId = next;
  unsaved = null;
  noStorage = null;
  const starting = next === null ? null : start(currentClient(), next);
  learner = starting;
  // Where nothing can be opened, waiting would not help.
  starting?.catch((error: unknown) => {
    if (learner !== starting) return;
    const full = (error as Error | null)?.name === "QuotaExceededError";
    noStorage = full ? "full" : "blocked";
    show(EMPTY_VIEW);
  });
  show(EMPTY_VIEW);
}

// Opens and closes the learner as people sign in and out, also in another tab.
// Stopping resolves when the learners there were are closed, so that a test can
// wait before its page goes.
export function followSession(followed: Client): () => Promise<void> {
  client = followed;
  // One that fails stays written down, for the next start.
  for (const id of toWipe()) void wipe(id).catch(() => undefined);
  // What is kept on the device says who is signed in. No session from the
  // library is not always signed out: one that could not be renewed, offline
  // perhaps, is still kept, so the learner carries on and their writes wait for
  // a token. Signing out removes it.
  const look = () => {
    // Followed until now: the only one whose session can have just been lost.
    // Another who took their place keeps them out of this.
    const before = userId;
    const stored = storedUserId();
    follow(stored);
    // Signing out takes the note away first, so this session was refused.
    if (stored !== null || before === null || !asked()[before]) return;
    sayFarewell("unconfirmed");
    void wipeLearner(before);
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
    return opened.then(() => undefined);
  };
}

// Ends the session on this device and removes what it kept, waiting for nothing
// but the device itself.
export async function forgetLearner(): Promise<void> {
  if (userId !== null) await wipeLearner(userId);
}

// The same for one learner, signed in or not: nobody else is signed out.
export async function wipeLearner(id: string): Promise<void> {
  localStorage.setItem(WIPE_KEY, JSON.stringify([...toWipe(), id]));
  note(id, null);
  if (storedUserId() === id) localStorage.removeItem(SESSION_KEY);
  if (userId === id) follow(null);
  // Signed out either way: a wipe that fails is tried again.
  await wipe(id).catch(() => undefined);
}

// Noted before the server is asked to delete, so that it outlives the app.
export function noteDeletionAsked(id: string) {
  note(id, Date.now());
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

export function dismissUnsaved() {
  unsaved = null;
  show(view);
}

export const currentView = () => view;
export const currentUserId = () => userId;

export function subscribeView(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
