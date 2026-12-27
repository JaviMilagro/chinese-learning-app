// Finishing a talk, also one whose page went before it could (docs/contracts/
// api.md, Talk To Me). Its id stays on the device until the server answers.

import { api, ApiError } from "../../data/api";
import { openTalks, setTalkOpen } from "../../data/functions";
import type { Routes } from "../../lib/api-types";

// What the server will answer the same way for ever.
const REFUSED: readonly string[] = ["not_found", "conflict", "invalid"];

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

export async function finishTalk(
  id: string,
  body: Routes["POST /talk/sessions/{id}/finish"]["body"],
) {
  try {
    await api.finishTalk(id, body);
  } catch (error) {
    // Kept, and sent again.
    if (!(error instanceof ApiError && REFUSED.includes(error.code))) return;
  }
  await setTalkOpen(id, false).catch(() => undefined);
}

// The finish of each talk left open: its page went, or its finish got no
// answer. Nothing of what was said was kept, so it goes without. One at a time,
// so that who asks second waits for the first.
export async function finishKept() {
  await navigator.locks.request("talk-kept", async () => {
    for (const id of await openTalks()) {
      await navigator.locks.request(
        lockOf(id),
        { ifAvailable: true },
        async (free) => {
          if (free) await finishTalk(id, { conversationId: null, turns: [] });
        },
      );
    }
  });
}
