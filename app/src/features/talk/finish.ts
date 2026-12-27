// Finishing a talk, also one whose page went before it could (docs/contracts/
// api.md, Talk To Me). It stays on the device until the server answers.

import { api, ApiError } from "../../data/api";
import { openTalks, setTalk, type OpenTalk } from "../../data/functions";
import type { Routes } from "../../lib/api-types";

type Finish = Routes["POST /talk/sessions/{id}/finish"]["body"];

// What the server will answer the same way for ever.
const REFUSED: readonly string[] = ["not_found", "conflict", "invalid"];
// For this long a talk the server does not know may be one whose start is still
// on its way.
const STARTING_MS = 10 * 60_000;

// What failed to be sent, whole, while the page lives. No word of a talk is
// kept on the device.
const unsent = new Map<string, Finish>();

// The server will never take this talk: it is gone from the device, and no
// feedback comes of it.
export class Refused extends Error {}

const lockOf = (id: string) => `talk-${id}`;

// A talk under way is locked, in this tab or another, so that it is not
// finished under it. A page that goes lets go by itself. Returns the release.
export function holdTalk(id: string): () => void {
  let release: () => void = () => undefined;
  const over = new Promise<void>((resolve) => {
    release = resolve;
  });
  void navigator.locks.request(lockOf(id), () => over);
  return release;
}

// Answers what the server answers, and throws where it gave no answer: the talk
// is then kept. Where it refused for good, it throws `Refused`.
export async function finishTalk({ id, at }: OpenTalk, body: Finish) {
  const done = async () => {
    unsent.delete(id);
    await setTalk(id, null).catch(() => undefined);
  };
  let answer;
  try {
    answer = await api.finishTalk(id, body);
  } catch (error) {
    const code = error instanceof ApiError ? error.code : undefined;
    const starting = code === "not_found" && Date.now() - at < STARTING_MS;
    // Kept, and sent again.
    if (!code || !REFUSED.includes(code) || starting) {
      unsent.set(id, body);
      throw error;
    }
    await done();
    throw new Refused();
  }
  await done();
  return answer;
}

// The finish of each talk left open: its page went, or its finish got no
// answer. After a page load nothing of what was said is left, so it goes with
// the call alone. One at a time, so that who asks second waits for the first.
export async function finishKept() {
  await navigator.locks.request("talk-kept", async () => {
    for (const talk of await openTalks()) {
      await navigator.locks.request(
        lockOf(talk.id),
        { ifAvailable: true },
        async (free) => {
          if (!free) return;
          await finishTalk(
            talk,
            unsent.get(talk.id) ?? {
              conversationId: talk.conversationId,
              turns: [],
            },
            // What is kept is sent again another time.
          ).catch(() => undefined);
        },
      );
    }
  });
}
