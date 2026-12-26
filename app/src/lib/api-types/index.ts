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

export interface Endpoints {
  "DELETE /account": { body: undefined; result: undefined };
}

// The status of each route's answer when all went well.
export const STATUS = {
  "DELETE /account": 204,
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
