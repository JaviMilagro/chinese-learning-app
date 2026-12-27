// A marked mock as the stand-in project stores it, for the tests of the screens
// opened from its score report.

import { onboarded, type setUpShell } from "../../../data/test-shell";
import type { ResultRow } from "../../../data/results";

export function storeResult(
  shell: ReturnType<typeof setUpShell>,
  more: Partial<ResultRow> = {},
) {
  const id = crypto.randomUUID();
  shell.server.profiles.set(shell.me, onboarded());
  shell.server.results(shell.me).set(id, {
    id,
    mode: "mock",
    level: 3,
    status: "final",
    created_at: "2026-03-01T00:00:00+00:00",
    total_items: 6,
    correct_items: 6,
    missed: [],
    skills: null,
    asked: null,
    length: "full",
    delivery: "paper",
    form_id: "hsk3-full-1",
    sections: [],
    parts: [],
    total: 200,
    passed: true,
    band: null,
    ...more,
  });
  return id;
}
