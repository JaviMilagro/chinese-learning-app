// Generated from openapi.json by `npm run types`. Do not edit.

export type Code =
  | "not_signed_in"
  | "level_locked"
  | "not_found"
  | "conflict"
  | "invalid"
  | "cap_reached"
  | "provider_unavailable"
  | "not_available"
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
  Health: Health;
  MockAnswer: MockAnswer;
  MockRequest: MockRequest;
  MockResult: MockResult;
  NumberedFix: NumberedFix;
  NumberedPractice: NumberedPractice;
  PartCheck: PartCheck;
  PartCount: PartCount;
  Pinyin: Pinyin;
  PinyinAsked: PinyinAsked;
  SectionScore: SectionScore;
  Signals: Signals;
  SpeakingAttempt: SpeakingAttempt;
  SpeakingFeedback: SpeakingFeedback;
  SpokenAnswer: SpokenAnswer;
  TalkConnection: TalkConnection;
  TalkFinish: TalkFinish;
  TalkFinished: TalkFinished;
  TalkStart: TalkStart;
  TalkStarted: TalkStarted;
  Topic: Topic;
  Transcription: Transcription;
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
export interface PartCheck {
  note: string;
  part: 1 | 2 | 3;
  state: "done" | "partly" | "not_yet";
}
export interface Pinyin {
  pinyin: string;
}
export interface PinyinAsked {
  text: string;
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
export interface SpeakingAttempt {
  /**
   * @maxItems 50
   */
  answers: SpokenAnswer[];
  level: number;
  setId: string;
}
/**
 * What one answer of a practice came to, as POST /speaking/transcribe gave it.
 */
export interface SpokenAnswer {
  itemId: string;
  text: string;
  /**
   * @maxItems 100
   */
  uncertain?: string[];
}
/**
 * The blocks of ConversationFeedback, and how each part went.
 */
export interface SpeakingFeedback {
  fixes: NumberedFix[];
  grammarUsed: GrammarUse[];
  level: number;
  partChecks: PartCheck[];
  practicePhrases: NumberedPractice[];
  takeaway: string;
  words: Word[];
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
  "GET /mock/results/{id}/mark": {
    path: {
      id: string;
    };
    answer: MockResult;
  };
  "POST /mock/results/{id}/mark": {
    path: {
      id: string;
    };
    answer: MockResult;
  };
  "POST /speaking/feedback": {
    body: SpeakingAttempt;
    answer: SpeakingFeedback;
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
  "POST /talk/sessions/{id}/pinyin": {
    path: {
      id: string;
    };
    body: PinyinAsked;
    answer: Pinyin;
  };
}

// The status of each route's answer when all went well, and its media type.
export const ROUTES = {
  "DELETE /account": { status: 204, type: null },
  "POST /mock/results": { status: 200, type: "application/json" },
  "GET /mock/results/{id}/mark": { status: 200, type: "application/json" },
  "POST /mock/results/{id}/mark": { status: 200, type: "application/json" },
  "POST /speaking/feedback": { status: 200, type: "application/json" },
  "POST /speaking/transcribe": { status: 200, type: "application/json" },
  "POST /talk/sessions": { status: 200, type: "application/json" },
  "POST /talk/sessions/{id}/finish": { status: 200, type: "application/json" },
  "POST /talk/sessions/{id}/pinyin": { status: 200, type: "application/json" },
} as const;

export const CODES: readonly string[] = [
  "not_signed_in",
  "level_locked",
  "not_found",
  "conflict",
  "invalid",
  "cap_reached",
  "provider_unavailable",
  "not_available",
  "internal",
];
