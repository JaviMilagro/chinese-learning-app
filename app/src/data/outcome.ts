// docs/contracts/app.md, Offline: what the server's answer means for a queued write.
export type Outcome = "sent" | "refused" | "retry";

export interface ServerAnswer {
  // 0 when there was no answer at all.
  status: number;
  // The database's or PostgREST's error code, when the answer carries one.
  code?: string;
}

// The database saying that the write itself is wrong: what our functions raise
// (P0001), not allowed (42501), a bad value (22…) or a broken rule (23…).
const WRONG_WRITE = /^(P0001|42501|2[23][0-9A-Z]{3})$/;

export function outcomeOf({ status, code = "" }: ServerAnswer): Outcome {
  if (status >= 200 && status < 300) return "sent";
  // A duplicate: an earlier attempt already stored it.
  if (status === 409 && code === "23505") return "sent";
  if (status === 422) return "refused";
  if ((status === 400 || status === 403) && WRONG_WRITE.test(code))
    return "refused";
  // Anything else may work later: no connection, 401, 429, 5xx, a server that
  // is behind the app (404, PGRST…) or a proxy's page without a code.
  return "retry";
}
