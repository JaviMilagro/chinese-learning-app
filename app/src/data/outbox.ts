// The writes a learner made that the server does not have yet, kept in IndexedDB
// (docs/contracts/app.md, Offline). A screen shows them on top of the server's
// rows, so a change is visible at once.

import { Unsaved } from "../lib/unsaved";
import { keepMarked, type ResultRow, type SubmissionRow } from "./results";
import { inTurn, withoutLost, type UpdateRow } from "./rows";
import { onWake } from "./wake";

export interface Write {
  // A database function and its arguments.
  fn: string;
  args: Record<string, unknown>;
  // When the learner did it, for what the screen shows until the server answers.
  at?: string;
}

// The server's rows as last read, kept for use offline.
export interface Saved {
  // Null when the user has no profile yet; absent before the first read.
  profile?: object | null;
  // A profile kept before the first read.
  first?: object;
  rows: object[];
  // The retest list and the test results, each a list read whole.
  retests?: object[];
  results?: object[];
  submissions?: object[];
  // The mock under way, as text. It is this device's alone, and never sent.
  exam?: string;
  // The English help picked for Talk To Me. The same: this device's alone.
  talkHelp?: string;
  // Whether that call shows pinyin, "on" or "off". The same.
  talkPinyin?: string;
  // What the games remember. The same.
  games?: object;
  heard?: object;
  // What the device keeps of the words (lib/known). This device's alone.
  words?: object;
}

// A talk whose finish the server has not answered yet. Nothing that was said.
export interface OpenTalk {
  id: string;
  // When it was started, in milliseconds.
  at: number;
  // Its call, once there is one.
  conversationId: string | null;
}

// What the server has stored, to put over the saved rows.
export interface Stored {
  profile?: object | null;
  rows?: object[];
  retests?: object[];
  results?: object[];
  submissions?: object[];
}

export interface Queued extends Write {
  id: number;
}

export interface Refused extends Queued {
  reason: string;
}

export type Answer =
  // `lost`: the states of this write the server did not take (rows.ts).
  | ({ outcome: "sent"; lost?: string[] } & Stored)
  // `unanswered`: the answer says nothing about this write, such as none at
  // all, so the next would likely get the same.
  | { outcome: "retry"; unanswered?: true }
  | { outcome: "refused"; reason: string };

// Sends one write as `userId`, and must not send it as anyone else. A write can
// arrive twice (the app closed before the answer), so it must be safe to repeat.
export type Send = (
  write: Write,
  context: { userId: string; signal: AbortSignal },
) => Promise<Answer>;

export const SEND_TIMEOUT_MS = 30_000;
export const FIRST_RETRY_MS = 2_000;
export const LAST_RETRY_MS = 5 * 60_000;

// Everything kept on the device for one user lives in this one database.
const databaseName = (userId: string) => `learner:${userId}`;

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("IndexedDB request failed"));
    };
  });

const committed = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onabort = () => {
      reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
    };
  });

function open(name: string): Promise<IDBDatabase> {
  const request = indexedDB.open(name, 1);
  request.onupgradeneeded = () => {
    for (const store of ["queue", "refused"])
      request.result.createObjectStore(store, {
        keyPath: "id",
        autoIncrement: true,
      });
    request.result.createObjectStore("rows", {
      keyPath: ["kind", "item_key"],
    });
    request.result.createObjectStore("profile");
  };
  return result(request);
}

// Rejects when `signal` aborts, so a send that ignores it cannot hold the lock.
const aborted = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => {
      reject(new Error("send aborted"));
    });
  });

// Opens the outbox of `userId`. Another tab can close it, by wiping the user's
// data: listeners are then told, `closed` is true and every call rejects.
// Removes everything kept for this user. Open connections close themselves.
export async function deleteOutbox(userId: string): Promise<void> {
  await result(indexedDB.deleteDatabase(databaseName(userId)));
}

export async function openOutbox(userId: string, send: Send) {
  const name = databaseName(userId);
  // Nothing is awaited between this and `onversionchange` below: another tab's
  // wipe that asks in that gap would be missed, and wait for this connection.
  const database = await open(name);
  // Tells the other tabs that the lists changed.
  const channel = new BroadcastChannel(name);
  // `mockOnly`: nothing but the mock under way changed.
  const listeners = new Set<(mockOnly: boolean) => void>();
  const stopper = new AbortController();
  // A function, because it can change across any await.
  const closed = () => stopper.signal.aborted;
  // The one retry that waits: until `timer` fires, so do the writes up to `upTo`,
  // those that were queued when a send that failed was started.
  let retry: { upTo: number; timer: ReturnType<typeof setTimeout> } | undefined;
  let delay = FIRST_RETRY_MS;

  // The server's answers the device would not take, laid over what it holds
  // (`snapshot`). What it does take of them later, here or in another tab, is
  // no longer laid over it.
  let unkept: Stored | undefined;
  const rowKey = (row: object) => {
    const { kind, item_key } = row as UpdateRow;
    return `${kind} ${item_key}`;
  };
  // The parts of an answer that say something.
  const said = (answer: Stored) =>
    Object.entries(answer).filter(([, value]) => value !== undefined);
  const forget = (taken: Stored) => {
    if (!unkept) return;
    const rows = new Set(taken.rows?.map(rowKey));
    const lists = new Set(said(taken).map(([key]) => key));
    unkept = {
      ...Object.fromEntries(
        Object.entries(unkept).filter(([key]) => !lists.has(key)),
      ),
      rows: unkept.rows?.filter((row) => !rows.has(rowKey(row))),
    };
  };
  const remember = (answer: Stored) => {
    unkept ??= {};
    forget(answer);
    unkept = {
      ...unkept,
      ...Object.fromEntries(said(answer)),
      rows: [...(unkept.rows ?? []), ...(answer.rows ?? [])],
    };
  };

  const notify = (mockOnly = false) => {
    for (const listener of listeners)
      // A listener's mistake must not fail a write that is already stored.
      try {
        listener(mockOnly);
      } catch (error) {
        console.error(error);
      }
  };
  const post = (message: Stored | "exam" | null) => {
    if (!closed()) channel.postMessage(message);
    else {
      // Closed while the write was being stored: the other tabs still hear it.
      const last = new BroadcastChannel(name);
      last.postMessage(message);
      last.close();
    }
  };
  // `taken`: what the device has just stored of the server's.
  const changed = (taken?: Stored) => {
    if (taken) forget(taken);
    notify();
    post(taken ?? null);
  };

  const firstQueued = (wanted: (write: Queued) => boolean) =>
    new Promise<Queued | undefined>((resolve, reject) => {
      const request = database
        .transaction("queue")
        .objectStore("queue")
        .openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        const write = cursor?.value as Queued | undefined;
        if (cursor && write && !wanted(write)) cursor.continue();
        else resolve(write);
      };
      request.onerror = () => {
        reject(request.error ?? new Error("IndexedDB request failed"));
      };
    });

  // Committed at once, here and below: left to itself a transaction waits for the
  // page to hear its answer, and one closed or loaded again at that moment would
  // drop a write behind it.
  const all = <T>(store: "queue" | "refused", count?: number) => {
    const transaction = database.transaction(store);
    const read = transaction.objectStore(store).getAll(null, count);
    transaction.commit();
    return result(read as IDBRequest<T[]>);
  };

  // Raised by every profile kept outside the lock, in any tab: what was read
  // before is older than that profile, and must not be put over it.
  const stampIn = (transaction: IDBTransaction) =>
    result(
      transaction.objectStore("profile").get("stamp") as IDBRequest<
        number | undefined
      >,
    );
  const stamp = () => stampIn(database.transaction("profile"));

  const merge = async <T>(
    store: IDBObjectStore,
    key: "results" | "submissions",
    fresh: T[],
    keyOf: (row: T) => string,
    marked: (row: T) => boolean,
  ) => {
    const old = (await result(store.get(key))) as T[] | undefined;
    store.put(keepMarked(old, fresh, keyOf, marked), key);
  };

  // `since`: the stamp when the read behind `stored` began.
  const put = async (
    transaction: IDBTransaction,
    { profile, rows, retests, results, submissions }: Stored,
    since: number | undefined,
  ) => {
    const store = transaction.objectStore("profile");
    for (const row of rows ?? []) transaction.objectStore("rows").put(row);
    if (retests) store.put(retests, "retests");
    if (results)
      await merge<ResultRow>(
        store,
        "results",
        results as ResultRow[],
        (row) => row.id,
        (row) => row.status === "final",
      );
    if (submissions)
      await merge<SubmissionRow>(
        store,
        "submissions",
        submissions as SubmissionRow[],
        (row) => `${row.test_result_id} ${row.item_id}`,
        (row) => row.feedback !== null,
      );
    if (profile !== undefined && (await stampIn(transaction)) === since)
      store.put(profile, "me");
  };

  // The states the server did not take are kept beside the profile, so that a
  // write built on one is left out whenever it is made, in any tab. One is added
  // for each refused answer and none is removed until signing out. Those a
  // device would not keep are this tab's alone.
  const lostHere = new Set<string>();
  const lostIn = async (transaction: IDBTransaction) =>
    new Set([
      ...(((await result(transaction.objectStore("profile").get("lost"))) as
        string[] | undefined) ?? []),
      ...lostHere,
    ]);
  const keepLost = (transaction: IDBTransaction, lost: Set<string>) => {
    // A full device would take no longer list, and the round would end here.
    const kept = [...lost].filter((state) => !lostHere.has(state));
    if (kept.length) transaction.objectStore("profile").put(kept, "lost");
  };

  // Takes out of the queue what was built on a state the server did not take,
  // and says whether anything was.
  const prune = async (transaction: IDBTransaction, states: string[]) => {
    const queue = transaction.objectStore("queue");
    const lost = await lostIn(transaction);
    for (const state of states) lost.add(state);
    let pruned = false;
    if (lost.size)
      for (const write of (await result(queue.getAll())) as Queued[]) {
        const left = withoutLost(write, lost);
        if (left === write) continue;
        pruned = true;
        if (left) queue.put(left);
        else queue.delete(write.id);
      }
    keepLost(transaction, lost);
    return pruned;
  };
  const pruneQueued = async () => {
    const transaction = database.transaction(["queue", "profile"], "readwrite");
    const pruned = await prune(transaction, []);
    await committed(transaction);
    return pruned;
  };

  // One transaction, so the screen never sees the write gone and the old row.
  const settle = async (
    write: Queued,
    answer: Answer,
    since: number | undefined,
  ) => {
    const transaction = database.transaction(
      ["queue", "refused", "rows", "profile"],
      "readwrite",
    );
    transaction.objectStore("queue").delete(write.id);
    if (answer.outcome === "sent") {
      await put(transaction, answer, since);
      if (answer.lost?.length) await prune(transaction, answer.lost);
    }
    if (answer.outcome === "refused")
      transaction
        .objectStore("refused")
        .put({ ...write, reason: answer.reason });
    await committed(transaction);
  };

  // Runs `work` with a signal that aborts when the outbox closes or the answer
  // takes too long, and gives up then even if `work` ignores it. Built without
  // AbortSignal.any, which the oldest supported browsers lack.
  const bounded = async <T>(work: (signal: AbortSignal) => Promise<T>) => {
    const giveUp = new AbortController();
    const abort = () => {
      giveUp.abort();
    };
    const tooLong = setTimeout(abort, SEND_TIMEOUT_MS);
    stopper.signal.addEventListener("abort", abort);
    try {
      return await Promise.race([work(giveUp.signal), aborted(giveUp.signal)]);
    } finally {
      clearTimeout(tooLong);
      stopper.signal.removeEventListener("abort", abort);
    }
  };

  const attempt = async ({ fn, args }: Write): Promise<Answer> => {
    try {
      return await bounded((signal) => send({ fn, args }, { userId, signal }));
    } catch {
      // It gave up, or threw with nothing to say.
      return { outcome: "retry", unanswered: true };
    }
  };

  // At most one retry is waiting, so more writes do not push it further away.
  const retryLater = (upTo: number) => {
    if (closed()) return;
    if (retry) {
      retry.upTo = Math.max(retry.upTo, upTo);
      return;
    }
    const timer = setTimeout(() => {
      // Under the lock, so it changes nothing under a round.
      void pump(() => {
        forgetRetry();
        delay = Math.min(delay * 2, LAST_RETRY_MS);
      });
    }, delay);
    retry = { upTo, timer };
  };
  const forgetRetry = () => {
    clearTimeout(retry?.timer);
    retry = undefined;
  };

  // A round starts with the writes after the last one sent out, so one that
  // never gets an answer does not keep the others from being sent. It is kept on
  // the device, for every tab, before each send: the app can close before the
  // answer. Only a hint, so a device that cannot keep it still sends.
  const startAfter = async (id: number) => {
    try {
      const transaction = database.transaction("profile", "readwrite");
      transaction.objectStore("profile").put(id, "last");
      await committed(transaction);
    } catch {
      // The next round starts where this one did.
    }
  };

  // The next write that waits for no retry, is not in `tried` and has nothing
  // ahead of it that it has to follow: first among those after the last sent.
  const nextWrite = async (tried: ReadonlySet<number>) => {
    const last =
      (await result(
        database
          .transaction("profile")
          .objectStore("profile")
          .get("last") as IDBRequest<number | undefined>,
      )) ?? 0;
    const after = retry?.upTo ?? 0;
    const first = (from: number) => {
      const free = inTurn();
      return firstQueued(
        (write) =>
          free(write) &&
          write.id > from &&
          write.id > after &&
          !tried.has(write.id),
      );
    };
    return (await first(last)) ?? first(0);
  };

  // How many writes are waiting to go without being kept.
  let direct = 0;

  // One round: each write that waits for nothing, at most once, until one gets
  // no answer. The lock is shared by all tabs, so only one of them is sending.
  const drain = async () => {
    const tried = new Set<number>();
    // The newest write that was queued when a send that failed was started.
    let failed = 0;
    while (!closed()) {
      const [head] = await all<Queued>("queue", 1);
      // Closed while reading: its signal has fired and will not fire again.
      if (closed()) return;
      if (!head) {
        forgetRetry();
        delay = FIRST_RETRY_MS;
        return;
      }
      // A screen can still have been rating a state that was refused since. It
      // goes even while a retry waits, or it would show until then.
      if (await pruneQueued()) {
        changed();
        continue;
      }
      const next = await nextWrite(tried);
      if (closed()) return;
      // A write the device could not keep goes first: it was made first.
      if (!next || direct) break;
      const queued = await result(
        database.transaction("queue").objectStore("queue").getAllKeys(),
      );
      await startAfter(next.id);
      const since = await stamp();
      const answer = await attempt(next);
      // Fails if closed meanwhile: the write then stays for next time. So does
      // one whose answer cannot be stored.
      const stored =
        answer.outcome !== "retry" &&
        (await settle(next, answer, since).then(
          () => true,
          () => false,
        ));
      tried.add(next.id);
      if (stored) {
        changed(answer.outcome === "sent" ? answer : undefined);
        delay = FIRST_RETRY_MS;
        continue;
      }
      failed = Number(queued.at(-1));
      // Again, as the connection may have come back while it was out. A device
      // that cannot store one answer would store no other: the next round
      // starts with this write again.
      await startAfter(answer.outcome === "retry" ? next.id : next.id - 1);
      // With no answer, the next would likely get none. A write the server
      // cannot take now is passed by.
      if (answer.outcome !== "retry" || answer.unanswered) break;
    }
    if (failed) retryLater(failed);
  };

  // `first` is done under the lock, after any send that is out has had its say.
  async function pump(first?: () => void): Promise<void> {
    try {
      await navigator.locks.request(name, () => {
        first?.();
        return drain();
      });
    } catch {
      // IndexedDB failed. Once closed there is nothing left to do.
      retryLater(0);
    }
  }

  // Sends without waiting for a retry's time.
  const flush = () => pump(forgetRetry);

  const online = () => {
    // Nothing got through without a connection: the oldest goes first again.
    // A send that is out has its say after this.
    void startAfter(0);
    delay = FIRST_RETRY_MS;
    void flush();
  };

  const close = () => {
    stopper.abort();
    forgetRetry();
    channel.close();
    database.close();
  };

  // Released by the abort in close().
  addEventListener("online", online, { signal: stopper.signal });
  // A server that slept, a handed-in mock's among others, has answered: what
  // waits for it goes now.
  onWake(online, stopper.signal);
  // Another tab changed the lists. This one queues for the lock too, so it
  // takes over if that tab closes with a write unsent.
  channel.onmessage = ({ data }: MessageEvent<Stored | "exam" | null>) => {
    if (data === "exam") {
      notify(true);
      return;
    }
    if (data) forget(data);
    notify();
    void pump();
  };
  // Another tab is wiping this user's data.
  database.onversionchange = () => {
    close();
    notify();
  };
  void pump();

  // What this device alone keeps of the learner's. Null takes it away.
  async function own(
    key: "exam" | "talkHelp" | "talkPinyin",
    value: string | null,
  ) {
    const transaction = database.transaction("profile", "readwrite", {
      durability: "strict",
    });
    const store = transaction.objectStore("profile");
    if (value === null) store.delete(key);
    else store.put(value, key);
    transaction.commit();
    await committed(transaction);
    if (key === "exam") post("exam");
    else changed();
  }

  // The mock under way has its own read and news: it is stored at every answer,
  // and a read of everything kept would stand ahead of the next one, which the
  // app closed or loaded again at that moment would lose. The tab that writes it
  // reads it back itself (learner.ts).
  const exam = () => {
    const transaction = database.transaction("profile");
    const read = transaction.objectStore("profile").get("exam");
    transaction.commit();
    return result(read as IDBRequest<string | undefined>);
  };

  // Changes the mock under way from what the device holds, in one transaction, so
  // that no other tab writes in between. Nothing given back leaves it as it is,
  // and null takes it away.
  async function changeExam(
    change: (kept?: string) => string | null | undefined,
  ) {
    const transaction = database.transaction("profile", "readwrite", {
      durability: "strict",
    });
    const store = transaction.objectStore("profile");
    const next = change(
      await result(store.get("exam") as IDBRequest<string | undefined>),
    );
    if (next === null) store.delete("exam");
    else if (next !== undefined) store.put(next, "exam");
    transaction.commit();
    await committed(transaction);
    if (next !== undefined) post("exam");
  }

  // What the games or Listening remember, kept on this device alone. Read and
  // written in one transaction, so that two tabs lose neither's.
  async function changeOwn(
    key: "games" | "heard" | "words",
    change: (kept: unknown) => object,
  ) {
    const transaction = database.transaction("profile", "readwrite", {
      durability: "strict",
    });
    const store = transaction.objectStore("profile");
    store.put(change(await result(store.get(key))), key);
    await committed(transaction);
    changed();
  }

  // The talks left open.
  const openTalks = async () =>
    (await result(
      database
        .transaction("profile")
        .objectStore("profile")
        .get("talks") as IDBRequest<OpenTalk[] | undefined>,
    )) ?? [];
  // Keeps the talk as given, or takes it away. Read and written in one
  // transaction, so that two tabs lose neither's.
  async function setTalk(id: string, talk: OpenTalk | null) {
    const transaction = database.transaction("profile", "readwrite", {
      durability: "strict",
    });
    const store = transaction.objectStore("profile");
    const kept =
      (await result(
        store.get("talks") as IDBRequest<OpenTalk[] | undefined>,
      )) ?? [];
    const others = kept.filter((other) => other.id !== id);
    store.put(talk ? [...others, talk] : others, "talks");
    transaction.commit();
    await committed(transaction);
  }

  // Resolves once the write is stored on the device, not once it is sent.
  async function add(write: Write): Promise<void> {
    const transaction = database.transaction("queue", "readwrite", {
      durability: "strict",
    });
    transaction.objectStore("queue").add(write);
    transaction.commit();
    await committed(transaction);
    changed();
    void pump();
  }

  // For a write the device cannot keep: straight to the server, unless one of
  // the `ahead` it has to follow is still waiting.
  async function sendNow(write: Write, ahead: Promise<Queued[]>) {
    const newest = (await ahead).at(-1)?.id ?? 0;
    const free = inTurn();
    for (const earlier of await all<Queued>("queue"))
      if (earlier.id <= newest) free(earlier);
    const left = withoutLost(
      write,
      await lostIn(database.transaction("profile")),
    );
    if (!left) return;
    const answer = free(left) ? await attempt(left) : undefined;
    if (answer?.outcome !== "sent") throw new Unsaved();
    for (const state of answer.lost ?? []) lostHere.add(state);
    remember(answer);
    changed();
  }

  return {
    add,
    // As `add`, and where the device cannot keep the write, sends it at once.
    // False then; rejects with `Unsaved` if it did not get there either.
    async addOrSend(write: Write): Promise<boolean> {
      // Asked for before the write, so it holds only what was made before it.
      const ahead = all<Queued>("queue");
      ahead.catch(() => undefined);
      try {
        await add(write);
        return true;
      } catch {
        direct++;
        try {
          await navigator.locks.request(name, () => sendNow(write, ahead));
        } finally {
          direct--;
          void pump();
        }
        return false;
      }
    },
    unsent: () => all<Queued>("queue"),
    // The saved rows and the writes not yet in them, read at the same moment.
    async snapshot(): Promise<Saved & { unsent: Queued[] }> {
      const transaction = database.transaction(["queue", "rows", "profile"]);
      const kept = <T>(key: string) =>
        result(
          transaction.objectStore("profile").get(key) as IDBRequest<
            T | undefined
          >,
        );
      const read = Promise.all([
        result(
          transaction.objectStore("queue").getAll() as IDBRequest<Queued[]>,
        ),
        result(
          transaction.objectStore("rows").getAll() as IDBRequest<object[]>,
        ),
        kept<object | null>("me"),
        kept<object>("first"),
        kept<object[]>("retests"),
        kept<object[]>("results"),
        kept<object[]>("submissions"),
        kept<string>("exam"),
        kept<string>("talkHelp"),
        kept<string>("talkPinyin"),
        kept<object>("games"),
        kept<object>("heard"),
        kept<object>("words"),
      ]);
      // A write made next waits for this one.
      transaction.commit();
      const [
        unsent,
        rows,
        profile,
        first,
        retests,
        results,
        submissions,
        exam,
        talkHelp,
        talkPinyin,
        games,
        heard,
        words,
      ] = await read;
      const { rows: newer = [], ...lists } = unkept ?? {};
      return {
        unsent,
        profile,
        first,
        retests,
        results,
        submissions,
        exam,
        talkHelp,
        talkPinyin,
        games,
        heard,
        words,
        ...lists,
        // Of two rows of one item, the later one counts (rows.ts, viewOf).
        rows: [...rows, ...newer],
      };
    },
    // Replaces the saved rows with a fresh read. It holds the sending lock, so
    // an older read never lands on top of what a write has just stored.
    async replace(
      read: (
        signal: AbortSignal,
      ) => Promise<Stored & Required<Pick<Stored, "profile" | "rows">>>,
    ): Promise<void> {
      await navigator.locks.request(name, async () => {
        // Closed while waiting for the lock: `bounded` would not be aborted.
        if (closed()) return;
        const since = await stamp();
        const fresh = await bounded(read);
        try {
          const transaction = database.transaction(
            ["rows", "profile"],
            "readwrite",
          );
          transaction.objectStore("rows").clear();
          await put(transaction, fresh, since);
          await committed(transaction);
          changed(fresh);
        } catch (error) {
          if (closed()) throw error;
          remember(fresh);
          changed();
        }
      });
    },
    // A profile the server has just answered with, kept at once: waiting for the
    // lock would wait for whatever is being sent. Before the first read it is
    // kept apart, so that the rows do not pass for read.
    async keep(profile: object): Promise<void> {
      try {
        const transaction = database.transaction("profile", "readwrite");
        const store = transaction.objectStore("profile");
        store.put(((await stampIn(transaction)) ?? 0) + 1, "stamp");
        const read = (await result(store.get("me"))) !== undefined;
        store.put(profile, read ? "me" : "first");
        await committed(transaction);
        changed({ profile });
      } catch (error) {
        // The server has it, so it is no change that could be lost.
        if (closed()) throw error;
        remember({ profile });
        changed();
      }
    },
    // A mock as the server has just answered it, with its sentences if they
    // could be read.
    async keepMock(
      row: ResultRow,
      sentences: SubmissionRow[] | undefined,
    ): Promise<void> {
      // The lists with this mock as it is now. One not read yet stays unread.
      const marked = async (store: IDBObjectStore): Promise<Stored> => {
        const results = (unkept?.results ??
          (await result(store.get("results")))) as ResultRow[] | undefined;
        const submissions = (unkept?.submissions ??
          (await result(store.get("submissions")))) as
          SubmissionRow[] | undefined;
        return {
          results: results?.map((had) => (had.id === row.id ? row : had)),
          submissions:
            submissions && sentences
              ? [
                  ...submissions.filter((had) => had.test_result_id !== row.id),
                  ...sentences,
                ]
              : undefined,
        };
      };
      try {
        const transaction = database.transaction("profile", "readwrite");
        const store = transaction.objectStore("profile");
        const lists = await marked(store);
        for (const [key, value] of Object.entries(lists))
          if (value) store.put(value, key);
        await committed(transaction);
        changed(lists);
      } catch (error) {
        if (closed()) throw error;
        remember(
          await marked(database.transaction("profile").objectStore("profile")),
        );
        changed();
      }
    },
    // Null takes it away.
    setExam: (exam: string | null) => own("exam", exam),
    changeExam,
    exam,
    setTalkHelp: (help: string) => own("talkHelp", help),
    setTalkPinyin: (shown: "on" | "off") => own("talkPinyin", shown),
    changeOwn,
    openTalks,
    setTalk,
    refused: () => all<Refused>("refused"),
    // The learner has seen the report.
    async dismiss(id: number): Promise<void> {
      const transaction = database.transaction("refused", "readwrite");
      transaction.objectStore("refused").delete(id);
      await committed(transaction);
      changed();
    },
    subscribe(listener: (mockOnly: boolean) => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    flush,
    close,
    get closed() {
      return closed();
    },
    // Sign out and account deletion: removes everything kept for this user.
    async wipe(): Promise<void> {
      close();
      await result(indexedDB.deleteDatabase(name));
    },
  };
}
