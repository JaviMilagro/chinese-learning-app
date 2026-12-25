import { expect, test } from "vitest";
import {
  CLIP_LIMIT_MS,
  CONTENT_MAX_LEVEL,
  DAILY_WORDS,
  transcriptRetentionDays,
} from "./config";

// The schema. Later files win, as a later migration would.
const sql = import.meta.glob<string>("../../../supabase/migrations/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
});

// docs/architecture.md, Level rules 1: v1 has content for HSK 1–3.
test("CONTENT_MAX_LEVEL equals content_max_level() in the database", () => {
  const defined = Object.keys(sql)
    .sort()
    .flatMap((file) => [
      ...(sql[file] ?? "").matchAll(
        /function public\.content_max_level\(\)[\s\S]*?select (\d+)/g,
      ),
    ]);
  expect(Number(defined.at(-1)?.[1])).toBe(CONTENT_MAX_LEVEL);
  expect(CONTENT_MAX_LEVEL).toBe(3);
});

// docs/architecture.md, Privacy: transcripts are deleted after 7 days.
test("transcripts are kept 7 days", () => {
  expect(transcriptRetentionDays).toBe(7);
});

// docs/vocabulary.md 5.1: a goal of five new words a day.
test("the daily goal is 5 words", () => {
  expect(DAILY_WORDS).toBe(5);
});

// docs/contracts/app.md, Recorded audio.
test("a clip is given up after 30 seconds", () => {
  expect(CLIP_LIMIT_MS).toBe(30_000);
});
