// Generated from openapi.json by `npm run types`. Do not edit.

export type Code =
  | "not_signed_in"
  | "level_locked"
  | "not_found"
  | "conflict"
  | "invalid"
  | "cap_reached"
  | "provider_unavailable"
  | "internal";

export interface Api {
  Models: Models;
  Routes: Routes;
}
export interface Models {
  Code: Code;
  ErrorDetail: ErrorDetail;
  ErrorResponse: ErrorResponse;
}
export interface ErrorDetail {
  code: Code;
  message: string;
  resetsAt?: string | null;
}
export interface ErrorResponse {
  error: ErrorDetail;
}
export interface Routes {
  "DELETE /account": {
    answer: undefined;
  };
}

// The status of each route's answer when all went well, and its media type.
export const ROUTES = {
  "DELETE /account": { status: 204, type: null },
} as const;

export const CODES: readonly string[] = [
  "not_signed_in",
  "level_locked",
  "not_found",
  "conflict",
  "invalid",
  "cap_reached",
  "provider_unavailable",
  "internal",
];
