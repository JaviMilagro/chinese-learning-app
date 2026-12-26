// A signed-in learner for the browser tests: a session kept on the device, and
// the stand-in project's answers about them.

import type { BrowserContext } from "@playwright/test";

const USER = "00000000-0000-4000-8000-000000000001";
const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const SESSION = JSON.stringify({
  access_token: `${encode({ alg: "HS256" })}.${encode({ sub: USER, exp: 4102444800 })}.c2ln`,
  refresh_token: "r",
  expires_at: 4102444800,
  token_type: "bearer",
  user: { id: USER },
});

// The rows the learner has, by table, as the database names their columns.
export type Rows = Partial<
  Record<"review_items" | "retest_items" | "test_results", object[]>
>;

// Signs the context in as `name`, at HSK 2. A write to a table is answered as
// stored; it does not change what is read afterwards.
export async function signedIn(
  context: BrowserContext,
  name = "Ana",
  rows: Rows = {},
) {
  await context.addInitScript((session) => {
    localStorage.setItem("chinese-learning-app.auth", session);
  }, SESSION);
  const profile = {
    user_id: USER,
    display_name: name,
    hsk_level: 2,
    highest_unlocked_level: 3,
    onboarded: true,
  };
  await context.route("https://supabase.test/**", (route) => {
    const { pathname, searchParams } = new URL(route.request().url());
    const table = pathname.split("/rest/v1/")[1] ?? "";
    if (table === "profiles") return route.fulfill({ json: [profile] });
    if (route.request().method() !== "GET") return route.fulfill({ json: [] });
    const all = (rows[table as keyof Rows] ?? []) as { mode?: string }[];
    // The results are asked for one mode at a time.
    const mode = searchParams.get("mode")?.replace("eq.", "");
    return route.fulfill({
      json: mode ? all.filter((row) => row.mode === mode) : all,
    });
  });
}
