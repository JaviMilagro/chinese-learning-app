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
  TalkConnection: TalkConnection;
  TalkFinish: TalkFinish;
  TalkFinished: TalkFinished;
  TalkStart: TalkStart;
  TalkStarted: TalkStarted;
  Turn: Turn;
}
export interface ErrorDetail {
  code: Code;
  message: string;
  resetsAt?: string | null;
}
export interface ErrorResponse {
  error: ErrorDetail;
}
export interface TalkConnection {
  conversationToken: string;
  dynamicVariables: Dynamicvariables;
  firstMessage: string;
  speed: number;
}
export interface Dynamicvariables {
  [k: string]: string | number;
}
export interface TalkFinish {
  conversationId?: string | null;
  /**
   * @maxItems 200
   */
  turns: Turn[];
}
export interface Turn {
  asrLowConfidence?: boolean;
  speaker: "agent" | "user";
  zh: string;
}
export interface TalkFinished {
  feedback?: null;
  reason?: "too_short" | null;
}
export interface TalkStart {
  englishHelp: "none" | "stuck" | "guided";
  id: string;
  level: number;
  topicId?: string | null;
}
export interface TalkStarted {
  connection: TalkConnection;
  maxSeconds: number;
  sessionId: string;
}
export interface Routes {
  "DELETE /account": {
    answer: undefined;
  };
  "POST /talk/sessions": {
    body: TalkStart;
    answer: TalkStarted;
  };
  "POST /talk/sessions/{id}/finish": {
    path: {
      id: string;
    };
    body: TalkFinish;
    answer: TalkFinished;
  };
}

// The status of each route's answer when all went well, and its media type.
export const ROUTES = {
  "DELETE /account": { status: 204, type: null },
  "POST /talk/sessions": { status: 200, type: "application/json" },
  "POST /talk/sessions/{id}/finish": { status: 200, type: "application/json" },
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
