// The Supabase client, and requests made as one particular user.

import { createClient } from "@supabase/supabase-js";

const SETTINGS = [
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
] as const;

// The names of the settings app/.env does not give.
export function missingSettings(): string[] {
  return SETTINGS.filter((name) => !import.meta.env[name]);
}

export type Client = ReturnType<typeof createSupabase>;

export function createSupabase() {
  const missing = missingSettings();
  if (missing.length > 0)
    throw new Error(`Missing in app/.env: ${missing.join(", ")}`);
  return createClient(
    String(import.meta.env.VITE_SUPABASE_URL),
    String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY),
  );
}

// The token to send as `userId`, or null when that is not who is signed in now.
// A request must carry this token itself: the client would otherwise use the
// session it has when the request leaves, which can be someone else's.
export async function tokenFor(
  client: Client,
  userId: string,
): Promise<string | null> {
  const { data } = await client.auth.getSession();
  return data.session?.user.id === userId ? data.session.access_token : null;
}
