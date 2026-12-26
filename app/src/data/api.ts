// The backend (docs/contracts/api.md), typed by the server's OpenAPI. Features
// call `api` and never fetch from the server themselves.

import {
  CODES,
  STATUS,
  type Endpoints,
  type ErrorResponse,
} from "../lib/api-types";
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
  const body = (await response.json().catch(() => null)) as {
    error?: { code?: unknown; resetsAt?: string | null };
  } | null;
  const { code, resetsAt } = body?.error ?? {};
  return typeof code === "string" && CODES.includes(code)
    ? new ApiError(code as ApiCode, resetsAt ?? undefined)
    : unavailable();
}

async function call<K extends keyof Endpoints>(
  route: K,
): Promise<Endpoints[K]["result"]> {
  const base = apiUrl();
  if (!base) throw unavailable();
  const [method = "", path = ""] = route.split(" ");
  const authorization = `Bearer ${await token()}`;
  const response = await fetch(base + path, {
    method,
    headers: { authorization },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => {
    throw unavailable();
  });
  if (response.status !== STATUS[route]) throw await errorOf(response);
  // Every route so far answers with nothing.
  return undefined;
}

export const api = {
  // Removes the account and all it holds. Sign out afterwards.
  deleteAccount: () => call("DELETE /account"),
};
