// The writes a learner made that the server does not have yet, kept in IndexedDB
// (docs/contracts/app.md, Offline). A screen shows them on top of the server's
// rows, so a change is visible at once.

import { keepMarked, type ResultRow, type SubmissionRow } from "./results";
import { withoutLost } from "./rows";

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
  // `unanswered`: nothing came back, so the next would get nothing either.
  | { outcome: "retry"; unanswered?: true }
  | { outcome: "refused"; reason: string };

// Sends one write as `userId`, and must not send it as anyone else. A write can
// arrive twice (the app closed before the answer), so it must be safe to repeat.
export type Send = (
  write: Write,
  context: { userId: string; signal: AbortSignal },
) => Promise<Answer>;

const isMock = ({ fn }: Write) => fn === "submit_mock";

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
  const database = await open(name);
  // Tells the other tabs that the lists changed.
  const channel = new BroadcastChannel(name);
  const listeners = new Set<() => void>();
  const stopper = new AbortController();
  // A function, because it can change across any await.
  const closed = () => stopper.signal.aborted;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let delay = FIRST_RETRY_MS;
  // Mocks have a retry of their own, as nothing waits for one. While its timer
  // is set, the mocks up to `waiting` wait for it.
  let waiting = 0;
  let mockTimer: ReturnType<typeof setTimeout> | undefined;
  let mockDelay = FIRST_RETRY_MS;
  // The last mock that got no answer. A round starts with those after it, so
  // one that never gets an answer does not keep the others from being sent.
  let silent = 0;

  const notify = () => {
    for (const listener of listeners)
      // A listener's mistake must not fail a write that is already stored.
      try {
        listener();
      } catch (error) {
        console.error(error);
      }
  };
  const changed = () => {
    notify();
    if (!closed()) channel.postMessage(null);
    else {
      // Closed while the write was being stored: the other tabs still hear it.
      const last = new BroadcastChannel(name);
      last.postMessage(null);
      last.close();
    }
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

  const all = <T>(store: "queue" | "refused", count?: number) =>
    result(
      database
        .transaction(store)
        .objectStore(store)
        .getAll(null, count) as IDBRequest<T[]>,
    );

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
  // for each refused answer and none is removed until signing out.
  const lostIn = async (transaction: IDBTransaction) =>
    new Set(
      (await result(transaction.objectStore("profile").get("lost"))) as
        string[] | undefined,
    );
  const keepLost = (transaction: IDBTransaction, lost: Set<string>) => {
    if (lost.size) transaction.objectStore("profile").put([...lost], "lost");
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

  const attempt = async ({ fn, args }: Queued): Promise<Answer> => {
    try {
      return await bounded((signal) => send({ fn, args }, { userId, signal }));
    } catch {
      // It gave up, or threw with nothing to say.
      return { outcome: "retry", unanswered: true };
    }
  };

  // At most one retry is waiting, so more writes do not push it further away.
  const retryLater = () => {
    if (timer !== undefined || closed()) return;
    timer = setTimeout(() => {
      timer = undefined;
      delay = Math.min(delay * 2, LAST_RETRY_MS);
      void pump();
    }, delay);
  };
  const forgetRetry = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const forgetMockRetry = () => {
    clearTimeout(mockTimer);
    mockTimer = undefined;
  };
  // Set at the end of a round, for every mock queued by then. It stays set until
  // the round it starts has the lock, so it changes nothing under a round.
  const retryMocksLater = async () => {
    const queued = await result(
      database.transaction("queue").objectStore("queue").getAllKeys(),
    );
    waiting = Number(queued.at(-1) ?? 0);
    if (mockTimer !== undefined || closed()) return;
    mockTimer = setTimeout(() => {
      void pump(() => {
        forgetMockRetry();
        mockDelay = Math.min(mockDelay * 2, LAST_RETRY_MS);
      });
    }, mockDelay);
  };

  // The next mock that waits for no time and is not in `tried`.
  const nextMock = async (tried: ReadonlySet<number>) => {
    const after = mockTimer === undefined ? 0 : waiting;
    const due = (one: Queued) =>
      isMock(one) && one.id > after && !tried.has(one.id);
    return (
      (await firstQueued((one) => due(one) && one.id > silent)) ??
      firstQueued(due)
    );
  };

  // The write to send now: the first that is no mock, unless its retry is
  // waiting, or else the next mock of this round. `head` is the first of all:
  // without a mock in the way, nothing more is read.
  const nextWrite = async (head: Queued, tried: ReadonlySet<number>) => {
    const write = isMock(head)
      ? await firstQueued((one) => !isMock(one))
      : head;
    if (!write) {
      forgetRetry();
      delay = FIRST_RETRY_MS;
    }
    if (write && timer === undefined) return write;
    return nextMock(tried);
  };

  // One round: the writes in order until one has to wait, and each mock that
  // waits for nothing at most once. The lock is shared by all tabs, so only one
  // of them is sending.
  const drain = async () => {
    // The mocks tried, and whether one has to be tried again.
    const tried = new Set<number>();
    let failed = false;
    while (!closed()) {
      const [head] = await all<Queued>("queue", 1);
      // Closed while reading: its signal has fired and will not fire again.
      if (closed()) return;
      if (!head) {
        forgetRetry();
        forgetMockRetry();
        delay = FIRST_RETRY_MS;
        mockDelay = FIRST_RETRY_MS;
        return;
      }
      // A screen can still have been rating a state that was refused since. It
      // goes even while a retry waits, or it would show until then.
      if (await pruneQueued()) {
        changed();
        continue;
      }
      const next = await nextWrite(head, tried);
      if (closed()) return;
      if (!next) break;
      const since = await stamp();
      const answer = await attempt(next);
      // Throws if closed meanwhile: the write then stays for next time. A mock
      // whose answer cannot be stored waits like one that got none.
      const stored =
        answer.outcome !== "retry" &&
        (await settle(next, answer, since).then(
          () => true,
          (error: unknown) => {
            if (!isMock(next)) throw error;
            return false;
          },
        ));
      if (stored) changed();
      if (!isMock(next)) {
        if (stored) delay = FIRST_RETRY_MS;
        else retryLater();
        continue;
      }
      tried.add(next.id);
      if (stored) mockDelay = FIRST_RETRY_MS;
      else {
        failed = true;
        // The next mock would fare no better. The next round starts after one
        // that got no answer.
        if (answer.outcome !== "retry") break;
        if (answer.unanswered) {
          silent = next.id;
          break;
        }
      }
    }
    if (failed && !closed()) await retryMocksLater();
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
      retryLater();
    }
  }

  // Sends without waiting for a retry's time.
  const flush = () =>
    pump(() => {
      forgetRetry();
      forgetMockRetry();
    });

  const online = () => {
    // Nothing got through without a connection: the oldest goes first again.
    silent = 0;
    delay = FIRST_RETRY_MS;
    mockDelay = FIRST_RETRY_MS;
    void flush();
  };

  const close = () => {
    stopper.abort();
    forgetRetry();
    forgetMockRetry();
    channel.close();
    database.close();
  };

  // Released by the abort in close().
  addEventListener("online", online, { signal: stopper.signal });
  // Another tab changed the lists. This one queues for the lock too, so it
  // takes over if that tab closes with a write unsent.
  channel.onmessage = () => {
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
    await committed(transaction);
  }

  return {
    // Resolves once the write is stored on the device, not once it is sent.
    async add(write: Write): Promise<void> {
      const transaction = database.transaction("queue", "readwrite", {
        durability: "strict",
      });
      transaction.objectStore("queue").add(write);
      await committed(transaction);
      changed();
      void pump();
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
      ] = await Promise.all([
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
      ]);
      return {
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
        const transaction = database.transaction(
          ["rows", "profile"],
          "readwrite",
        );
        transaction.objectStore("rows").clear();
        await put(transaction, fresh, since);
        await committed(transaction);
        changed();
      });
    },
    // A profile the server has just answered with, kept at once: waiting for the
    // lock would wait for whatever is being sent. Before the first read it is
    // kept apart, so that the rows do not pass for read.
    async keep(profile: object): Promise<void> {
      const transaction = database.transaction("profile", "readwrite");
      const store = transaction.objectStore("profile");
      store.put(((await stampIn(transaction)) ?? 0) + 1, "stamp");
      const read = (await result(store.get("me"))) !== undefined;
      store.put(profile, read ? "me" : "first");
      await committed(transaction);
      changed();
    },
    // A mock as the server has just answered it, with its sentences if they
    // could be read.
    async keepMock(
      row: ResultRow,
      sentences: SubmissionRow[] | undefined,
    ): Promise<void> {
      const transaction = database.transaction("profile", "readwrite");
      const store = transaction.objectStore("profile");
      const results = (await result(store.get("results"))) as
        ResultRow[] | undefined;
      // A list not read yet stays unread.
      if (results)
        store.put(
          results.map((had) => (had.id === row.id ? row : had)),
          "results",
        );
      const submissions = (await result(store.get("submissions"))) as
        SubmissionRow[] | undefined;
      if (submissions && sentences)
        store.put(
          [
            ...submissions.filter((had) => had.test_result_id !== row.id),
            ...sentences,
          ],
          "submissions",
        );
      await committed(transaction);
      changed();
    },
    // Null takes it away.
    setExam: (exam: string | null) => own("exam", exam),
    setTalkHelp: (help: string) => own("talkHelp", help),
    setTalkPinyin: (shown: "on" | "off") => own("talkPinyin", shown),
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
    subscribe(listener: () => void): () => void {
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
