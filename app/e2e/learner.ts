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

// Signs the context in as `name`, at HSK 2.
export async function signedIn(context: BrowserContext, name = "Ana") {
  await context.addInitScript((session) => {
    localStorage.setItem("chinese-learning-app.auth", session);
  }, SESSION);
  await context.route("https://supabase.test/**", (route) =>
    route.fulfill({
      json: route.request().url().includes("/profiles")
        ? [
            {
              user_id: USER,
              display_name: name,
              hsk_level: 2,
              highest_unlocked_level: 3,
              onboarded: true,
            },
          ]
        : [],
    }),
  );
}
