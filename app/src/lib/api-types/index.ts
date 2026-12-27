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
  Health: Health;
  MockAnswer: MockAnswer;
  MockRequest: MockRequest;
  MockResult: MockResult;
  PartCount: PartCount;
  SectionScore: SectionScore;
  TalkConnection: TalkConnection;
  TalkFinish: TalkFinish;
  TalkFinished: TalkFinished;
  TalkStart: TalkStart;
  TalkStarted: TalkStarted;
  Transcription: Transcription;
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
export interface Health {
  ok: boolean;
  open: ("talk" | "speaking" | "marking")[];
}
export interface MockAnswer {
  answer: string | null;
  itemId: string;
}
export interface MockRequest {
  /**
   * @maxItems 200
   */
  answers: MockAnswer[];
  delivery: "paper" | "computer";
  formId: string;
  id: string;
  length: "full" | "mini";
  level: number;
}
/**
 * A test_results row of a mock.
 */
export interface MockResult {
  band: string | null;
  correct_items: number;
  created_at: string;
  delivery: "paper" | "computer";
  form_id: string;
  id: string;
  length: "full" | "mini";
  level: number;
  missed: MockAnswer[];
  mode: "mock";
  parts: PartCount[];
  passed: boolean | null;
  sections: SectionScore[];
  status: "marking" | "final";
  total: number | null;
  total_items: number;
}
export interface PartCount {
  correct: number;
  id: string;
  items: number;
}
export interface SectionScore {
  id: string;
  score: number;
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
export interface Transcription {
  text: string;
  uncertain: string[];
}
export interface Routes {
  "DELETE /account": {
    answer: undefined;
  };
  "POST /mock/results": {
    body: MockRequest;
    answer: MockResult;
  };
  "POST /mock/results/{id}/mark": {
    path: {
      id: string;
    };
    answer: MockResult;
  };
  "POST /speaking/transcribe": {
    body: Blob;
    answer: Transcription;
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
  "POST /mock/results": { status: 200, type: "application/json" },
  "POST /mock/results/{id}/mark": { status: 200, type: "application/json" },
  "POST /speaking/transcribe": { status: 200, type: "application/json" },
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
