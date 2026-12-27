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
// `limit` is for a route that takes longer than the others, in ms.
export type Args<I> = keyof I extends never
  ? [input?: Record<string, never>, limit?: number]
  : Partial<I> extends I
    ? [input?: I, limit?: number]
    : [input: I, limit?: number];

// Exported for its tests: features call `api`.
export function call<R extends Route>(
  route: R,
  ...[input, limit = TIMEOUT_MS]: Args<Input<R>>
): Promise<Routes[R]["answer"]> {
  return request(route, input as Input<R> | undefined, token, () =>
    AbortSignal.timeout(limit),
  );
}

export const api = {
  // Removes the account and all it holds. Sign out afterwards.
  deleteAccount: (): Promise<void> => call("DELETE /account"),
  // Books talking time for a talk and gives what the call needs.
  startTalk: (body: Routes["POST /talk/sessions"]["body"]) =>
    call("POST /talk/sessions", { body }),
  // Gives back what was not used. The feedback is made while it waits.
  finishTalk: (
    id: string,
    body: Routes["POST /talk/sessions/{id}/finish"]["body"],
  ) => call("POST /talk/sessions/{id}/finish", { path: { id }, body }, 120_000),
};
