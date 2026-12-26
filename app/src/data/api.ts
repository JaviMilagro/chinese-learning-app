// The backend (docs/contracts/api.md), typed by the server's OpenAPI. Features
// call `api` and never fetch from the server themselves.

import { CODES, STATUS, type ErrorResponse } from "../lib/api-types";
import { learnerToken, TIMEOUT_MS } from "./account";
import { apiUrl } from "./supabase";

type ApiCode = ErrorResponse["error"]["code"];

// Every failure of a call. `provider_unavailable` also stands for no connection,
// no server, and an answer that is not the server's: trying again is safe.
export class ApiError extends Error {
  readonly code: ApiCode;
  // With `cap_reached`: when the cap is free again.
  readonly resetsAt: string | undefined;
  constructor(code: ApiCode, resetsAt?: string) {
    super(code);
    this.code = code;
    this.resetsAt = resetsAt;
  }
}

const unavailable = () => new ApiError("provider_unavailable");

async function token() {
  try {
    return (await learnerToken()).token;
  } catch (error) {
    throw error instanceof Error && error.message === "nobody is signed in"
      ? new ApiError("not_signed_in")
      : unavailable();
  }
}

// The server's error in an answer, or that it is not one of the server's.
async function errorOf(response: Response) {
  // The server's shape, as far as it is believed: each field is looked at.
  const body = (await response
    .json()
    .catch(() => null)) as Partial<ErrorResponse> | null;
  const code = body?.error?.code;
  const resetsAt = body?.error?.resetsAt;
  if (!code || !CODES.includes(code)) return unavailable();
  return new ApiError(
    code,
    typeof resetsAt === "string" && !Number.isNaN(Date.parse(resetsAt))
      ? resetsAt
      : undefined,
  );
}

// No route so far takes or answers with anything (scripts/routes.mjs).
async function call(route: keyof typeof STATUS): Promise<void> {
  const base = apiUrl();
  if (!base) throw unavailable();
  const [method = "", path = ""] = route.split(" ");
  // One time limit for the call, the renewal of the token included.
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const authorization = `Bearer ${await token()}`;
  const response = await fetch(base + path, {
    method,
    headers: { authorization },
    signal,
    // A redirect could end on a 204 from somewhere else, and would read as done.
    redirect: "error",
  }).catch(() => {
    throw unavailable();
  });
  if (response.status !== STATUS[route]) throw await errorOf(response);
}

export const api = {
  // Removes the account and all it holds. Sign out afterwards.
  deleteAccount: () => call("DELETE /account"),
};
