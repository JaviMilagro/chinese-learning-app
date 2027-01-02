// The production build, made once in a run for every spec that needs it: Vite
// refuses a second build while one is running. playwright.config.ts names the
// folder and, when the run ends, has this file remove it.

import { execSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GAMES } from "./papers";

const folder = () => {
  const named = process.env.E2E_BUILD;
  if (!named) throw new Error("no folder for the build");
  return named;
};

// Whether this is the first to ask, and so the one to build.
function first() {
  mkdirSync(folder(), { recursive: true });
  try {
    mkdirSync(join(folder(), "lock"));
    return true;
  } catch {
    return false;
  }
}

// The folder of the built app, to read and serve but not to change. It is
// built with the stand-in project of playwright.config.ts.
export async function builtApp() {
  const app = join(folder(), "app");
  const done = join(folder(), "done");
  const failed = join(folder(), "failed");
  if (first()) {
    try {
      execSync(`npx vite build --outDir "${app}" --emptyOutDir`, {
        env: {
          ...process.env,
          VITE_SUPABASE_URL: "https://supabase.test",
          VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
          VITE_API_URL: "https://api.test",
          VITE_SERVER_SLEEPS: "true",
          // So that a game can be played with no connection.
          GAMES_DIR: GAMES,
        },
        stdio: "pipe",
      });
    } catch (error) {
      writeFileSync(failed, "");
      throw error;
    }
    writeFileSync(done, "");
  }
  while (!existsSync(done)) {
    if (existsSync(failed)) throw new Error("the build failed elsewhere");
    await new Promise((again) => setTimeout(again, 250));
  }
  return app;
}

export default function remove() {
  // A browser may still be letting go of its files.
  rmSync(folder(), { recursive: true, force: true, maxRetries: 10 });
}
