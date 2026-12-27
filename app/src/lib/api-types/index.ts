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
  ConversationFeedback: ConversationFeedback;
  ErrorDetail: ErrorDetail;
  ErrorResponse: ErrorResponse;
  GrammarUse: GrammarUse;
  NumberedFix: NumberedFix;
  NumberedPractice: NumberedPractice;
  Signals: Signals;
  TalkConnection: TalkConnection;
  TalkFinish: TalkFinish;
  TalkFinished: TalkFinished;
  TalkStart: TalkStart;
  TalkStarted: TalkStarted;
  Topic: Topic;
  Turn: Turn;
  Word: Word;
}
export interface ConversationFeedback {
  durationSeconds: number;
  fixes: NumberedFix[];
  grammarUsed: GrammarUse[];
  learnerTurnCount: number;
  level: number;
  practicePhrases: NumberedPractice[];
  sessionId: string;
  takeaway: string;
  topic: Topic | null;
  turnCount: number;
  words: Word[];
}
export interface NumberedFix {
  grammarId: string | null;
  id: string;
  note: string;
  rightPy: string;
  rightZh: string;
  wrongPy: string;
  wrongZh: string;
}
export interface GrammarUse {
  grammarId: string;
  note: string;
  pattern: string;
}
export interface NumberedPractice {
  id: string;
  note: string;
  pinyin: string;
  reasonTag: "asr_uncertain" | "used_help" | "hesitated";
  word: string;
}
export interface Topic {
  id: string;
  pinyin: string;
  title: string;
  zh: string;
}
export interface Word {
  level: number;
  meanings: string[];
  pinyin: string;
  word: string;
}
export interface ErrorDetail {
  code: Code;
  message: string;
  resetsAt?: string | null;
}
export interface ErrorResponse {
  error: ErrorDetail;
}
/**
 * What the learner asked help for, or stopped at, during the talk.
 */
export interface Signals {
  /**
   * @maxItems 50
   */
  hesitated?: string[];
  /**
   * @maxItems 50
   */
  usedHelp?: string[];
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
  signals?: Signals1;
  /**
   * @maxItems 200
   */
  turns: Turn[];
}
/**
 * What the learner asked help for, or stopped at, during the talk.
 */
export interface Signals1 {
  /**
   * @maxItems 50
   */
  hesitated?: string[];
  /**
   * @maxItems 50
   */
  usedHelp?: string[];
}
export interface Turn {
  asrLowConfidence?: boolean;
  speaker: "agent" | "user";
  zh: string;
}
export interface TalkFinished {
  feedback?: ConversationFeedback | null;
  reason?: ("too_short" | "cap_reached") | null;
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
