// The writes a learner made that the server does not have yet, kept in IndexedDB
// (docs/contracts/app.md, Offline). A screen shows them on top of the server's
// rows, so a change is visible at once.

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
  rows: object[];
}

// What the server has stored, to put over the saved rows.
export interface Stored {
  profile?: object | null;
  rows?: object[];
}

export interface Queued extends Write {
  id: number;
}

export interface Refused extends Queued {
  reason: string;
}

export type Answer =
  | ({ outcome: "sent" } & Stored)
  | { outcome: "retry" }
  | { outcome: "refused"; reason: string };

// Sends one write as `userId`, and must not send it as anyone else. A write can
// arrive twice (the app closed before the answer), so it must be safe to repeat.
export type Send = (
  write: Write,
  context: { userId: string; signal: AbortSignal },
) => Promise<Answer>;

export const SEND_TIMEOUT_MS = 30_000;
export const FIRST_RETRY_MS = 2_000;
const LAST_RETRY_MS = 5 * 60_000;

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

  const notify = () => {
    for (const listener of listeners) listener();
  };
  const changed = () => {
    notify();
    channel.postMessage(null);
  };

  const all = <T>(store: "queue" | "refused") =>
    result(
      database.transaction(store).objectStore(store).getAll() as IDBRequest<
        T[]
      >,
    );

  const put = (transaction: IDBTransaction, { profile, rows }: Stored) => {
    if (profile !== undefined)
      transaction.objectStore("profile").put(profile, "me");
    for (const row of rows ?? []) transaction.objectStore("rows").put(row);
  };

  // One transaction, so the screen never sees the write gone and the old row.
  const settle = async (write: Queued, answer: Answer) => {
    const transaction = database.transaction(
      ["queue", "refused", "rows", "profile"],
      "readwrite",
    );
    transaction.objectStore("queue").delete(write.id);
    if (answer.outcome === "sent") put(transaction, answer);
    if (answer.outcome === "refused")
      transaction
        .objectStore("refused")
        .put({ ...write, reason: answer.reason });
    await committed(transaction);
  };

  // Aborts when the outbox closes or the server takes too long.
  const deadline = () =>
    AbortSignal.any([stopper.signal, AbortSignal.timeout(SEND_TIMEOUT_MS)]);

  const attempt = async (write: Queued): Promise<Answer> => {
    const signal = deadline();
    const { fn, args } = write;
    try {
      return await Promise.race([
        send({ fn, args }, { userId, signal }),
        aborted(signal),
      ]);
    } catch {
      return { outcome: "retry" };
    }
  };

  const retryLater = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delay);
    delay = Math.min(delay * 2, LAST_RETRY_MS);
  };

  // Sends in order until the queue is empty or a write has to wait. The lock is
  // shared by all tabs, so only one of them is sending.
  const drain = async () => {
    while (!closed()) {
      const [next] = await all<Queued>("queue");
      if (!next) return;
      const answer = await attempt(next);
      // Closed or wiped while sending: the write stays for next time.
      if (closed()) return;
      if (answer.outcome === "retry") {
        retryLater();
        return;
      }
      await settle(next, answer);
      delay = FIRST_RETRY_MS;
      changed();
    }
  };

  async function flush(): Promise<void> {
    try {
      await navigator.locks.request(name, drain);
    } catch {
      // IndexedDB failed. Once closed there is nothing left to do.
      if (!closed()) retryLater();
    }
  }

  const online = () => void flush();

  const close = () => {
    stopper.abort();
    clearTimeout(timer);
    removeEventListener("online", online);
    channel.close();
    database.close();
  };

  addEventListener("online", online);
  channel.onmessage = notify;
  // Another tab is wiping this user's data.
  database.onversionchange = close;
  void flush();

  return {
    // Resolves once the write is stored on the device, not once it is sent.
    async add(write: Write): Promise<void> {
      const transaction = database.transaction("queue", "readwrite", {
        durability: "strict",
      });
      transaction.objectStore("queue").add(write);
      await committed(transaction);
      changed();
      void flush();
    },
    unsent: () => all<Queued>("queue"),
    // The saved rows and the writes not yet in them, read at the same moment.
    async snapshot(): Promise<Saved & { unsent: Queued[] }> {
      const transaction = database.transaction(["queue", "rows", "profile"]);
      const [unsent, rows, profile] = await Promise.all([
        result(
          transaction.objectStore("queue").getAll() as IDBRequest<Queued[]>,
        ),
        result(
          transaction.objectStore("rows").getAll() as IDBRequest<object[]>,
        ),
        result(
          transaction.objectStore("profile").get("me") as IDBRequest<
            object | null | undefined
          >,
        ),
      ]);
      return { unsent, rows, profile };
    },
    // Replaces the saved rows with a fresh read. It holds the sending lock, so
    // an older read never lands on top of what a write has just stored.
    async replace(
      read: (signal: AbortSignal) => Promise<Required<Stored>>,
    ): Promise<void> {
      await navigator.locks.request(name, async () => {
        const signal = deadline();
        const fresh = await Promise.race([read(signal), aborted(signal)]);
        if (closed()) return;
        const transaction = database.transaction(
          ["rows", "profile"],
          "readwrite",
        );
        transaction.objectStore("rows").clear();
        put(transaction, fresh);
        await committed(transaction);
        changed();
      });
    },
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
    // Sign out and account deletion: removes everything kept for this user.
    async wipe(): Promise<void> {
      close();
      await result(indexedDB.deleteDatabase(name));
    },
  };
}
