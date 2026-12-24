import { expect, test } from "vitest";
import { CONTENT_MAX_LEVEL, transcriptRetentionDays } from "./config";

// The schema, wherever it lives: in docs/contracts/ until it becomes the first
// migration. Later files win, as a later migration would.
const sql = import.meta.glob<string>(
  ["../../../docs/contracts/schema.sql", "../../../supabase/migrations/*.sql"],
  { query: "?raw", import: "default", eager: true },
);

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
