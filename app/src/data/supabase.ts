// The Supabase client, and requests made as one particular user.

import { createClient } from "@supabase/supabase-js";
import { wake } from "./wake";

// Where the client keeps the session.
export const SESSION_KEY = "chinese-learning-app.auth";

// Our database functions that return nothing. The others that write return how
// many rows they stored.
const VOID = ["set_level", "complete_onboarding"];

// The writes made straight to a table, each with the statuses of its answer.
// All of them ask for their rows.
const TABLE_WRITES: Record<string, Record<string, number[] | undefined>> = {
  "/rest/v1/profiles": { PATCH: [200], POST: [201] },
  "/rest/v1/retest_items": { POST: [200, 201], DELETE: [200] },
  "/rest/v1/test_results": { POST: [200, 201] },
};

// Whether this is an answer the database really gives to this request.
function isOurAnswer(
  path: string,
  method: string,
  status: number,
  body: string,
) {
  const fn = path.split("/rest/v1/rpc/")[1];
  if (fn === undefined) {
    // A list of rows, read or written.
    const given =
      method === "GET" || TABLE_WRITES[path]?.[method]?.includes(status);
    return given === true && body.startsWith("[");
  }
  return VOID.includes(fn)
    ? status === 204
    : status === 200 && /^\d+$/.test(body);
}

// docs/contracts/app.md, Offline. postgrest-js reads an empty 404, or one with
// the body "[]", as a success, and a proxy or a wrong address answers like
// that. So the real answer is looked at first, and anything else is an error.
// A table write with no rule of its own is refused here, so it waits and is
// never lost.
async function checkedFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const response = await fetch(input, init);
  const { pathname } = new URL(input instanceof Request ? input.url : input);
  if (!pathname.startsWith("/rest/v1/")) return response;
  const body = await response.clone().text();
  const unexpected = response.ok
    ? !isOurAnswer(pathname, init?.method ?? "GET", response.status, body)
    : response.status === 404 && (body === "" || body.startsWith("["));
  return unexpected
    ? Response.json({ message: "not the database's answer" }, { status: 502 })
    : response;
}

// The backend's address, without a slash at its end. Undefined while there is
// none: no server is deployed.
export const apiUrl = () =>
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
  undefined;

// Read by their full names: the build then holds these and no other.
const settings = () => ({
  url: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined,
});

const isServerAddress = (url: string) => {
  const parsed = URL.canParse(url) ? new URL(url) : null;
  return (
    parsed?.pathname === "/" &&
    (parsed.protocol === "https:" ||
      (parsed.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)))
  );
};

// What is wrong with app/.env, one line for each setting.
export function settingProblems(): string[] {
  const { url, key } = settings();
  const problems: string[] = [];
  if (!url) problems.push("VITE_SUPABASE_URL is missing");
  else if (!isServerAddress(url))
    problems.push("VITE_SUPABASE_URL is not an https address without a path");
  if (!key) problems.push("VITE_SUPABASE_PUBLISHABLE_KEY is missing");
  const api = apiUrl();
  // Exactly the origin: each route's path is put straight after it.
  if (api && !(isServerAddress(api) && new URL(api).origin === api))
    problems.push("VITE_API_URL is not an https origin such as https://<host>");
  return problems;
}

export type Client = ReturnType<typeof createSupabase>;

// An address that carries tokens is not a way in: whoever wrote the link would
// choose the account. They are taken out before anything reads them, so that
// they do not stay in the history either.
function dropTokens() {
  const url = new URL(location.href);
  if (/(access|refresh|provider)_token=/.test(url.search + url.hash))
    history.replaceState(history.state, "", url.pathname);
}

export function createSupabase() {
  const problems = settingProblems();
  if (problems.length > 0)
    throw new Error(`In app/.env: ${problems.join(", ")}`);
  const { url, key } = settings();
  dropTokens();
  // The app's start: a server that sleeps is woken quietly
  // (docs/contracts/app.md, A server that sleeps).
  const server = apiUrl();
  if (server) void wake(server);
  return createClient(String(url), String(key), {
    // With PKCE a sign-in link works only in the browser that asked for it.
    auth: {
      storageKey: SESSION_KEY,
      flowType: "pkce",
      // Each link and each try at Google keeps its own code verifier, named in
      // the address it comes back to. With a single one, asking again and being
      // refused, or cancelling Google, threw away the first link's.
      experimental: { appendPkceFlowIdToRedirects: true },
    },
    global: { fetch: checkedFetch },
  });
}

// The session kept on the device, whether or not it can be renewed now.
export function storedSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as {
      access_token?: string;
      user?: { id?: string; user_metadata?: Record<string, unknown> };
    } | null;
  } catch {
    return null;
  }
}

export const storedUserId = (): string | null =>
  storedSession()?.user?.id ?? null;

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
