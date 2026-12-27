// The feedback on one written sentence, as the server stores it
// (server/app/services/mock_marking.py).

import type { Level } from "../../../lib/content-types";

export interface Suggested {
  word: string;
  pinyin: string;
  level: Level;
  meanings: string[];
}

export interface Feedback {
  estimatedScore: number;
  requiredWordUsed: boolean | null;
  criteria: {
    id: string;
    label: string;
    score: number;
    max: number;
    // Empty where the note was not fit to show.
    note: string;
  }[];
  correctedText: string;
  edits: { original: string; corrected: string; reason: string }[];
  suggestedVocab: Suggested[];
}

// Null until marked.
export const isMarked = (feedback: unknown): feedback is Feedback =>
  typeof feedback === "object" &&
  feedback !== null &&
  "estimatedScore" in feedback;
