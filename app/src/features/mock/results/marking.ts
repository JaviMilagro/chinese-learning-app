// The marking of a mock's sentences (docs/test-me.md §10): what is known of it,
// in one place, for the score report that asks for it and the Mock tab.
//
//   asked ─ an answer "marking" ─▶ marking      either ─▶ final: the row is
//     ▲                              │ ▲         kept, and both screens show it
//     │ mark()                 2 × "nothing      │ an answer "marking"
//     │                          marks it"       │
//     └──────────────────────────── failed ──────┘
//   mark() at its cap: capped, or overdue when the cap's time is already past.
//   mark() where no marking can be had until the owner acts: closed.

import { useEffect, useSyncExternalStore } from "react";
import { ApiError, ServerError } from "../../../data/api";
import { lookAtMarking, markMock } from "../../../data/functions";

const LOOK_MS = 5_000;
// The server saying that nothing marks the result, this often with no answer
// "marking" in between, is a failure.
const REFUSALS = 2;

export interface Marking {
  at: "asked" | "marking" | "failed" | "capped" | "overdue" | "closed";
  // Our request for the marking is out: it is what tells of a failure then.
  asking: boolean;
  refused: number;
  // With "capped" and "overdue": when the cap is free again.
  resetsAt?: string | undefined;
}

const known = new Map<string, Marking>();
const news = new EventTarget();
const subscribe = (listener: () => void) => {
  news.addEventListener("change", listener);
  return () => {
    news.removeEventListener("change", listener);
  };
};

function put(id: string, change: Partial<Marking>) {
  const was = known.get(id) ?? { at: "asked", asking: false, refused: 0 };
  known.set(id, { ...was, ...change });
  news.dispatchEvent(new Event("change"));
}

// Only the server's own word for it: a lost answer, a proxy's page or another
// error of the server says nothing of the marking.
function count(id: string, error: unknown) {
  if (!(error instanceof ServerError && error.code === "provider_unavailable"))
    return;
  const refused = (known.get(id)?.refused ?? 0) + 1;
  put(id, refused < REFUSALS ? { refused } : { refused, at: "failed" });
}

// That marking cannot be had is remembered only while the report is open: opened
// again, it asks as if for the first time.
export function forgetClosed(id: string) {
  if (known.get(id)?.at === "closed") known.delete(id);
}

// Asks for the marking, unless our request for it is still out.
export function mark(id: string) {
  const was = known.get(id);
  if (was?.asking) return;
  put(id, {
    at: was?.at === "marking" ? "marking" : "asked",
    asking: true,
    refused: 0,
  });
  markMock(id).then(
    (status) => {
      // "marking": another request is marking it.
      put(id, {
        asking: false,
        ...(status === "marking" && { at: "marking" }),
      });
    },
    (error: unknown) => {
      put(id, { asking: false });
      if (error instanceof ApiError && error.code === "not_available") {
        put(id, { at: "closed" });
        return;
      }
      if (!(error instanceof ApiError && error.code === "cap_reached")) {
        count(id, error);
        return;
      }
      const { resetsAt } = error;
      // A time already past can be this device's clock running ahead, so the
      // cap is still said.
      const past = resetsAt !== undefined && Date.parse(resetsAt) <= Date.now();
      put(id, { at: past ? "overdue" : "capped", resetsAt });
    },
  );
}

async function look(id: string) {
  const asking = known.get(id)?.asking;
  try {
    if ((await lookAtMarking(id)) === "marking")
      put(id, { at: "marking", refused: 0 });
  } catch (error) {
    if (!asking) count(id, error);
  }
}

// What is known of the marking of this result, and looks at it every 5 s while
// the page is visible: at once when nothing is known. No id, for a result that
// waits for none.
export function useMarking(id: string | undefined): Marking | undefined {
  const marking = useSyncExternalStore(subscribe, () =>
    id === undefined ? undefined : known.get(id),
  );
  // The 5 s start anew when our request ends, so that no look follows its
  // answer at once.
  const asking = marking?.asking ?? false;
  useEffect(() => {
    if (!id) return;
    let out = false;
    const tick = async () => {
      const at = known.get(id)?.at;
      if (out || document.visibilityState !== "visible") return;
      // Nothing marks a result whose marking was not let through.
      if (at === "capped" || at === "overdue" || at === "closed") return;
      out = true;
      await look(id);
      out = false;
    };
    const timer = setInterval(() => void tick(), LOOK_MS);
    if (!known.has(id)) void tick();
    return () => {
      clearInterval(timer);
    };
  }, [id, asking]);
  return marking;
}
