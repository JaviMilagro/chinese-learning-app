// The backend (docs/contracts/api.md), typed by the server's OpenAPI. Features
// call `api` and never fetch from the server themselves.

import type { Routes } from "../lib/api-types";
import { learnerToken, TIMEOUT_MS } from "./account";
import {
  ApiError,
  NoAnswer,
  request,
  ServerError,
  unavailable,
  type Input,
  type Route,
} from "./request";
import { storedUserId } from "./supabase";
import { awake, heard, ready } from "./wake";

export { ApiError, NoAnswer, ServerError };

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

// What the server's answer, or the lack of one, says of whether it is awake.
async function noted<T>(answer: Promise<T>): Promise<T> {
  try {
    const value = await answer;
    heard(true);
    return value;
  } catch (error) {
    if (error instanceof ServerError) heard(true);
    // No answer, or the host's page in its place.
    else if (error instanceof ApiError && error.code === "provider_unavailable")
      heard(false);
    throw error;
  }
}

// Waits for a server that sleeps, before anything is sent to it: a call that
// costs is not sent to find out. It goes as the learner who asked for it, or
// not at all.
async function woken(signal: AbortSignal | undefined) {
  const asker = storedUserId();
  const up = await new Promise<boolean>((done, fail) => {
    const stop = () => {
      fail(unavailable());
    };
    if (signal?.aborted) stop();
    signal?.addEventListener("abort", stop);
    void awake().then((answered) => {
      signal?.removeEventListener("abort", stop);
      done(answered);
    });
  });
  if (!up) throw new NoAnswer();
  if (storedUserId() !== asker) throw new ApiError("not_signed_in");
}

// Exported for its tests: features call `api`.
export function call<R extends Route>(
  route: R,
  ...[input, limit = TIMEOUT_MS, signal]: Args<Input<R>>
): Promise<Routes[R]["answer"]> {
  const send = (given: () => AbortSignal) =>
    noted(request(route, input as Input<R> | undefined, token, given));
  // The time limit starts once the server is awake.
  const go = () => {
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
  };
  return ready() ? go() : woken(signal).then(go);
}

// A recording takes longer to send and to hear than other calls take, in ms.
const HEARING_MS = 60_000;
// The model may think for its 90 seconds before the reply.
const COACHING_MS = 120_000;

type Coaching = Routes["POST /speaking/feedback"]["answer"];
type Finished = Routes["POST /talk/sessions/{id}/finish"]["answer"];

// Whether `value` is an object with these fields of these types.
const has = (value: unknown, fields: Record<string, "string" | "number">) =>
  typeof value === "object" &&
  value !== null &&
  Object.entries(fields).every(
    ([name, type]) => typeof (value as Record<string, unknown>)[name] === type,
  );

const text = "string";
// What the screen reads of each list of a feedback.
const ITEMS = {
  grammarUsed: { grammarId: text, pattern: text, note: text },
  fixes: {
    id: text,
    wrongZh: text,
    wrongPy: text,
    rightZh: text,
    rightPy: text,
    note: text,
  },
  practicePhrases: {
    id: text,
    word: text,
    pinyin: text,
    reasonTag: text,
    note: text,
  },
  words: { word: text, pinyin: text, level: "number" },
} as const;
const PART_CHECK = { part: "number", state: text, note: text } as const;

const isLevel = (level: unknown) =>
  Number.isInteger(level) && Number(level) >= 1 && Number(level) <= 7;

// The blocks both feedbacks have, with words of a level the app knows.
function hasBlocks(value: unknown) {
  if (!has(value, { takeaway: text })) return false;
  const made = value as Coaching;
  return (
    Object.entries(ITEMS).every(([name, fields]) => {
      const list: unknown = made[name as keyof typeof ITEMS];
      return Array.isArray(list) && list.every((one) => has(one, fields));
    }) &&
    made.words.every((one) => isLevel(one.level) && Array.isArray(one.meanings))
  );
}

function isFeedback(value: unknown): value is Coaching {
  if (!hasBlocks(value)) return false;
  const { partChecks } = value as Coaching;
  // One for each part.
  return (
    Array.isArray(partChecks) &&
    partChecks.length === 3 &&
    partChecks.every((one) => has(one, PART_CHECK))
  );
}

// A finished talk: its feedback, or why it has none.
function isFinished(value: unknown): value is Finished {
  const { feedback, reason } = (value ?? {}) as Finished;
  if (!feedback) return reason === "too_short" || reason === "cap_reached";
  const topic: unknown = feedback.topic;
  return (
    hasBlocks(feedback) &&
    isLevel(feedback.level) &&
    has(feedback, { durationSeconds: "number" }) &&
    (!topic || has(topic, { title: text, zh: text, pinyin: text }))
  );
}

export const api = {
  // Removes the account and all it holds. Sign out afterwards.
  deleteAccount: (): Promise<void> => call("DELETE /account"),
  // Books talking time for a talk and gives what the call needs.
  startTalk: (body: Routes["POST /talk/sessions"]["body"]) =>
    call("POST /talk/sessions", { body }),
  // Gives back what was not used. The feedback is made while it waits.
  finishTalk: async (
    id: string,
    body: Routes["POST /talk/sessions/{id}/finish"]["body"],
  ) => {
    const route = "POST /talk/sessions/{id}/finish";
    const made: unknown = await call(
      route,
      { path: { id }, body },
      COACHING_MS,
    );
    // Anything else is not the server's answer: the talk is kept, and sent
    // again.
    if (!isFinished(made)) throw unavailable();
    return made;
  },
  // The pinyin of one turn of the talk under way.
  pinyinOf: (id: string, text: string) =>
    call("POST /talk/sessions/{id}/pinyin", { path: { id }, body: { text } }),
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
    // Anything else is not the server's answer, and none of it is shown.
    if (!isFeedback(made)) throw unavailable();
    return made;
  },
};
