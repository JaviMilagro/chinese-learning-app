// A signed-in learner for the browser tests: a session kept on the device, and
// the stand-in project's answers about them.

import type { BrowserContext, Page } from "@playwright/test";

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
export async function signedIn(
  context: BrowserContext,
  name = "Ana",
  level = 2,
  highest = 3,
) {
  await context.addInitScript((session) => {
    localStorage.setItem("chinese-learning-app.auth", session);
  }, SESSION);
  // The app wakes its server at the start (data/wake.ts). A spec that needs an
  // open section, or a server that sleeps, routes this again.
  await context.route("https://api.test/health", (route) =>
    route.fulfill({
      json: { ok: true, open: [] },
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await context.route("https://supabase.test/**", (route) =>
    route.fulfill({
      json: route.request().url().includes("/profiles")
        ? [
            {
              user_id: USER,
              display_name: name,
              hsk_level: level,
              highest_unlocked_level: highest,
              onboarded: true,
            },
          ]
        : [],
    }),
  );
}

// After `signedIn`: the same learner at HSK 3.
export const atLevel3 = (context: BrowserContext) =>
  signedIn(context, "Ana", 3);

// The mock the device holds, as text.
export const keptMock = (page: Page) =>
  page.evaluate(async () => {
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => {
          resolve(request.result);
        };
        request.onerror = () => {
          reject(new Error("not read"));
        };
      });
    for (const { name = "" } of await indexedDB.databases()) {
      if (!name.startsWith("learner:")) continue;
      const database = await done(indexedDB.open(name));
      const profile = database.transaction("profile").objectStore("profile");
      const kept = await done(profile.get("exam") as IDBRequest<string>);
      database.close();
      return kept;
    }
    return "";
  });
