// The writes a learner made that the server does not have yet, kept in IndexedDB
// (docs/contracts/app.md, Offline). A screen shows them on top of the server's
// rows, so a change is visible at once.

import type { Outcome } from "./outcome";

export interface Write {
  // A database function and its arguments.
  fn: string;
  args: Record<string, unknown>;
}

export interface Queued extends Write {
  id: number;
}

export interface Refused extends Queued {
  reason: string;
}

export type Answer =
  | { outcome: Exclude<Outcome, "refused"> }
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
  };

  const all = <T>(store: "queue" | "refused", count?: number) =>
    result(
      database
        .transaction(store)
        .objectStore(store)
        .getAll(null, count) as IDBRequest<T[]>,
    );

  const settle = async (write: Queued, answer: Answer) => {
    const transaction = database.transaction(["queue", "refused"], "readwrite");
    transaction.objectStore("queue").delete(write.id);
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
      return { outcome: "retry" };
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

  // Sends in order until the queue is empty or a write has to wait. The lock is
  // shared by all tabs, so only one of them is sending.
  const drain = async () => {
    while (!closed()) {
      const [next] = await all<Queued>("queue", 1);
      // Closed while reading: its signal has fired and will not fire again.
      if (closed()) return;
      if (!next) {
        forgetRetry();
        delay = FIRST_RETRY_MS;
        return;
      }
      // A retry is waiting: nothing is sent before its time.
      if (timer !== undefined) return;
      const answer = await attempt(next);
      if (answer.outcome === "retry") {
        retryLater();
        return;
      }
      // Throws if closed meanwhile: the write then stays for next time.
      await settle(next, answer);
      delay = FIRST_RETRY_MS;
      changed();
    }
  };

  async function pump(): Promise<void> {
    try {
      await navigator.locks.request(name, drain);
    } catch {
      // IndexedDB failed. Once closed there is nothing left to do.
      retryLater();
    }
  }

  // Sends now, without waiting for a retry's time.
  const flush = () => {
    forgetRetry();
    return pump();
  };

  const online = () => {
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
