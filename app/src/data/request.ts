// One request to the backend (docs/contracts/api.md), with whose token and
// which time limit left to the caller: `api` for a learner's call, the outbox
// for a queued one.

import {
  CODES,
  ROUTES,
  type ErrorResponse,
  type Routes,
} from "../lib/api-types";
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

export const unavailable = () => new ApiError("provider_unavailable");

// An error the server itself answered with, in its own shape.
export class ServerError extends ApiError {}

// Nothing came back at all: no connection, or the time was over.
export class NoAnswer extends ApiError {
  constructor() {
    super("provider_unavailable");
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
  return new ServerError(
    code,
    typeof resetsAt === "string" && !Number.isNaN(Date.parse(resetsAt))
      ? resetsAt
      : undefined,
  );
}

export type Route = keyof Routes;
// What a route is sent: `path` and `body`, as far as it has them.
export type Input<R extends Route> = Omit<Routes[R], "answer">;

interface Sent {
  path?: Record<string, string | number | boolean>;
  body?: unknown;
}

// A value that is empty, "." or ".." would name another path of the server, and
// half of a character pair cannot be written into one at all.
function address(path: string, named: NonNullable<Sent["path"]>) {
  try {
    return path.replace(/\{(\w+)\}/g, (_, name: string) => {
      const value = String(named[name] ?? "");
      if (["", ".", ".."].includes(value)) throw new Error("no path value");
      return encodeURIComponent(value);
    });
  } catch {
    throw new ApiError("invalid");
  }
}

// The answer of a route that went well: nothing, a JSON value or a file. One of
// another type is not the server's, such as a login portal's page.
async function answerOf(response: Response, type: string | null) {
  if (type === null) return undefined;
  const sent = response.headers.get("content-type")?.split(";")[0]?.trim();
  if (sent !== type) throw unavailable();
  const read: Promise<unknown> =
    type === "application/json" ? response.json() : response.blob();
  return read.catch(() => {
    throw unavailable();
  });
}

export async function request<R extends Route>(
  route: R,
  input: Input<R> | undefined,
  token: () => string | Promise<string>,
  signal: () => AbortSignal,
): Promise<Routes[R]["answer"]> {
  const base = apiUrl();
  if (!base) throw unavailable();
  const [method = "", path = ""] = route.split(" ");
  const sent: Sent = input ?? {};
  const url = base + address(path, sent.path ?? {});
  // One time limit for the call, the renewal of the token and the reading of
  // the answer included.
  const limit = signal();
  const headers: Record<string, string> = {
    authorization: `Bearer ${await token()}`,
  };
  // A file, such as a recording, goes as it is, under its own type.
  const file = sent.body instanceof Blob ? sent.body : undefined;
  const body =
    file ?? (sent.body === undefined ? undefined : JSON.stringify(sent.body));
  if (body !== undefined)
    headers["content-type"] = file ? file.type : "application/json";
  const response = await fetch(url, {
    method,
    headers,
    ...(body !== undefined && { body }),
    signal: limit,
    // A redirect could end on a 204 from somewhere else, and would read as done.
    redirect: "error",
  }).catch(() => {
    throw new NoAnswer();
  });
  const expected = ROUTES[route];
  if (response.status !== expected.status) throw await errorOf(response);
  return (await answerOf(response, expected.type)) as Routes[R]["answer"];
}
