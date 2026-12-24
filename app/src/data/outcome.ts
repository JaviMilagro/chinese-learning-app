// docs/contracts/app.md, Offline: what the server's answer means for a queued write.
export type Outcome = "sent" | "refused" | "retry";

export interface ServerAnswer {
  // 0 when there was no answer at all.
  status: number;
  // What the client made of the answer, when it was not the database's result.
  // It carries the database's or PostgREST's code when there is one.
  error?: { code?: string } | null;
}

// The database saying that the write itself is wrong: what our functions raise
// (P0001), not allowed (42501), a bad value (22…) or a broken rule (23…).
const WRONG_WRITE = /^(P0001|42501|2[23][0-9A-Z]{3})$/;
// One statement naming the same row twice (21…). PostgREST answers 500.
const SAME_ROW_TWICE = /^21[0-9A-Z]{3}$/;

export function outcomeOf({ status, error }: ServerAnswer): Outcome {
  // A 2xx with an error is not the database's answer: a login page, say.
  if (status >= 200 && status < 300 && !error) return "sent";
  const code = error?.code ?? "";
  if (status === 422 || SAME_ROW_TWICE.test(code)) return "refused";
  if ([400, 403, 409].includes(status) && WRONG_WRITE.test(code))
    return "refused";
  // Anything else may work later: no connection, 401, 429, 5xx, a server that
  // is behind the app (404, PGRST…) or a proxy's page without a code.
  return "retry";
}
