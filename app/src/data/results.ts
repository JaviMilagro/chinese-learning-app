// The retest list and the test results: their rows, the app's names for them,
// and what a screen shows with the unsent writes on top.

import type { MockRequest } from "../lib/api-types";
import type { Write } from "./outbox";

export interface RetestRow {
  item_id: string;
  level: number;
  added_at: string;
}

export interface RetestItem {
  itemId: string;
  level: number;
  addedAt: string;
}

// One missed item; `answer` is null when left blank.
export interface Missed {
  itemId: string;
  answer: string | null;
}

// What saveQuizResult stores (docs/test-me.md). `id` is a UUID, as the column
// is, made with crypto.randomUUID() when the quiz starts, so that saving it
// twice stores it once.
export interface QuizResult {
  id: ReturnType<Crypto["randomUUID"]>;
  level: number;
  totalItems: number;
  correctItems: number;
  missed: Missed[];
  skills: string[];
  // The id of every question asked.
  asked: string[];
}

export interface ResultRow {
  id: string;
  mode: "quiz" | "mock";
  level: number;
  status: "marking" | "final";
  created_at: string;
  total_items: number;
  correct_items: number;
  missed: Missed[];
  // Quiz only.
  skills: string[] | null;
  // Quiz only; null on one stored before these were kept.
  asked: string[] | null;
  // Mock only.
  length: "full" | "mini" | null;
  delivery: "paper" | "computer" | null;
  form_id: string | null;
  sections: { id: string; score: number }[] | null;
  parts: { id: string; correct: number; items: number }[] | null;
  total: number | null;
  passed: boolean | null;
  band: string | null;
}

export interface TestResult {
  id: string;
  mode: ResultRow["mode"];
  level: number;
  status: ResultRow["status"];
  createdAt: string;
  totalItems: number;
  correctItems: number;
  missed: Missed[];
  skills: string[] | null;
  asked: string[] | null;
  length: ResultRow["length"];
  delivery: ResultRow["delivery"];
  formId: string | null;
  sections: ResultRow["sections"];
  parts: ResultRow["parts"];
  total: number | null;
  passed: boolean | null;
  band: string | null;
}

// What a quiz writes of a row; the database fills in the rest.
export const toResultRow = (result: QuizResult) => ({
  id: result.id,
  mode: "quiz" as const,
  level: result.level,
  status: "final" as const,
  total_items: result.totalItems,
  correct_items: result.correctItems,
  missed: result.missed,
  skills: result.skills,
  asked: result.asked,
});

// A row nothing is known about.
const BLANK: ResultRow = {
  ...toResultRow({
    id: "00000000-0000-0000-0000-000000000000",
    level: 1,
    totalItems: 1,
    correctItems: 0,
    missed: [],
    skills: [],
    asked: [],
  }),
  asked: null,
  created_at: "",
  length: null,
  delivery: null,
  form_id: null,
  sections: null,
  parts: null,
  total: null,
  passed: null,
  band: null,
};
export const RETEST_COLUMNS = Object.keys({
  item_id: 0,
  level: 0,
  added_at: 0,
} satisfies Record<keyof RetestRow, 0>).join(",");

const toResult = (row: ResultRow): TestResult => ({
  id: row.id,
  mode: row.mode,
  level: row.level,
  status: row.status,
  createdAt: row.created_at,
  totalItems: row.total_items,
  correctItems: row.correct_items,
  missed: row.missed,
  skills: row.skills,
  asked: row.asked ?? null,
  length: row.length,
  delivery: row.delivery,
  formId: row.form_id,
  sections: row.sections,
  parts: row.parts,
  total: row.total,
  passed: row.passed,
  band: row.band,
});

// A Writing answer of a mock (supabase/migrations/0001_init.sql).
export interface SubmissionRow {
  test_result_id: string;
  item_id: string;
  answer_text: string;
  // Null until marked.
  feedback: unknown;
}

export interface WaitingMock {
  id: string;
  level: number;
  formId: string;
}

// The mocks still to be sent, oldest first, each once.
export const waitingMocksOf = (unsent: readonly Write[]): WaitingMock[] => [
  ...new Map(
    unsent
      .filter(({ fn }) => fn === "submit_mock")
      .map(({ args }) => args.p_request as MockRequest)
      .map(({ id, level, formId }) => [id, { id, level, formId }]),
  ).values(),
];

// Marking is not undone: a read that began before it ended must not put the
// unmarked row back over what the marking answered.
export function keepMarked<T>(
  old: readonly T[] | undefined,
  fresh: readonly T[],
  keyOf: (row: T) => string,
  marked: (row: T) => boolean,
): T[] {
  const before = new Map((old ?? []).map((row) => [keyOf(row), row]));
  return fresh.map((row) => {
    const had = before.get(keyOf(row));
    return had && marked(had) && !marked(row) ? had : row;
  });
}

// The level of a content item, from its id (docs/contracts/content.md, Ids).
export function levelOfItem(itemId: string): number {
  const level = /^hsk([1-7])-/.exec(itemId)?.[1];
  if (!level) throw new Error(`no level in the item id ${itemId}`);
  return Number(level);
}

// Oldest first: the server's order, then what waits to be sent, as queued.
// Undefined until the list has been read once.
export function retestsOf(
  saved: readonly RetestRow[] | undefined,
  unsent: readonly Write[],
): RetestItem[] | undefined {
  if (!saved) return undefined;
  const rows = new Map(saved.map((row) => [row.item_id, row]));
  for (const { fn, args, at = "" } of unsent) {
    if (fn === "clear_retest") rows.delete(args.p_item_id as string);
    if (fn === "add_retests")
      for (const item of args.p_items as Omit<RetestRow, "added_at">[])
        if (!rows.has(item.item_id))
          rows.set(item.item_id, { ...item, added_at: at });
  }
  return [...rows.values()].map((row) => ({
    itemId: row.item_id,
    level: row.level,
    addedAt: row.added_at,
  }));
}

// Newest first within each mode. What waits to be sent is newer than all that
// was read, the last queued first: the device's clock is compared with none.
// Undefined until the results have been read once.
export function resultsOf(
  saved: readonly ResultRow[] | undefined,
  unsent: readonly Write[],
): TestResult[] | undefined {
  if (!saved) return undefined;
  const stored = new Set(saved.map((row) => row.id));
  const waiting = new Map<string, ResultRow>();
  for (const { fn, args, at = "" } of unsent) {
    if (fn !== "save_quiz_result") continue;
    const result = args.p_result as ReturnType<typeof toResultRow>;
    if (!stored.has(result.id) && !waiting.has(result.id))
      waiting.set(result.id, { ...BLANK, ...result, created_at: at });
  }
  return [...[...waiting.values()].reverse(), ...saved].map(toResult);
}

// The questions asked in the quizzes of a level among these results, each once.
export const askedOf = (results: readonly TestResult[], level: number) => [
  ...new Set(
    results
      // A mock keeps none.
      .filter((r) => r.level === level)
      .flatMap((r) => r.asked ?? []),
  ),
];
