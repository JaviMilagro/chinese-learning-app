// The backend (docs/contracts/api.md), typed by the server's OpenAPI. Features
// call `api` and never fetch from the server themselves.

import type { Routes } from "../lib/api-types";
import { learnerToken, TIMEOUT_MS } from "./account";
import {
  ApiError,
  request,
  unavailable,
  type Input,
  type Route,
} from "./request";

export { ApiError };

async function token() {
  try {
    return (await learnerToken()).token;
  } catch (error) {
    throw error instanceof Error && error.message === "nobody is signed in"
      ? new ApiError("not_signed_in")
      : unavailable();
  }
}

// The arguments of a call after its route: nothing to send when the route takes
// nothing, and input that may be left out when the route needs none of it.
// `limit` is for a route that takes longer than the others, in ms. `signal` is
// for a caller that may give up first.
export type Args<I> = keyof I extends never
  ? [input?: Record<string, never>, limit?: number, signal?: AbortSignal]
  : Partial<I> extends I
    ? [input?: I, limit?: number, signal?: AbortSignal]
    : [input: I, limit?: number, signal?: AbortSignal];

// Exported for its tests: features call `api`.
export function call<R extends Route>(
  route: R,
  ...[input, limit = TIMEOUT_MS, signal]: Args<Input<R>>
): Promise<Routes[R]["answer"]> {
  const send = (given: () => AbortSignal) =>
    request(route, input as Input<R> | undefined, token, given);
  if (!signal) return send(() => AbortSignal.timeout(limit));
  if (signal.aborted) return Promise.reject(unavailable());
  // The two joined without AbortSignal.any, which the oldest supported
  // browsers lack.
  const giveUp = new AbortController();
  const abort = () => {
    giveUp.abort();
  };
  const tooLong = setTimeout(abort, limit);
  signal.addEventListener("abort", abort);
  return send(() => giveUp.signal).finally(() => {
    clearTimeout(tooLong);
    signal.removeEventListener("abort", abort);
  });
}

// A recording takes longer to send and to hear than other calls take, in ms.
const HEARING_MS = 60_000;
// The model may think for its 90 seconds before the reply.
const COACHING_MS = 120_000;

export const api = {
  // Removes the account and all it holds. Sign out afterwards.
  deleteAccount: (): Promise<void> => call("DELETE /account"),
  // The words of one spoken answer. `signal` gives up on it.
  transcribe: async (audio: Blob, signal: AbortSignal) => {
    const heard: unknown = await call(
      "POST /speaking/transcribe",
      { body: audio },
      HEARING_MS,
      signal,
    );
    // Anything else is not the server's answer.
    const { text, uncertain } = (heard ?? {}) as Partial<
      Routes["POST /speaking/transcribe"]["answer"]
    >;
    if (typeof text !== "string" || !Array.isArray(uncertain))
      throw unavailable();
    return { text, uncertain };
  },
  // The feedback on a practice of HSK Speaking. `signal` gives up on it.
  speakingFeedback: async (
    attempt: Input<"POST /speaking/feedback">["body"],
    signal: AbortSignal,
  ) => {
    const route = "POST /speaking/feedback";
    const made: unknown = await call(
      route,
      { body: attempt },
      COACHING_MS,
      signal,
    );
    // Anything else is not the server's answer.
    const feedback = (made ?? {}) as Routes[typeof route]["answer"];
    const lists = [
      "grammarUsed",
      "fixes",
      "practicePhrases",
      "words",
      "partChecks",
    ] as const;
    if (
      typeof feedback.takeaway !== "string" ||
      !lists.every((name) => Array.isArray(feedback[name]))
    )
      throw unavailable();
    return feedback;
  },
};
